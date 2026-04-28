import { watch } from "chokidar";
import { readFileSync, readdirSync, statSync, openSync, readSync, closeSync } from "fs";
import { join, basename } from "path";
import { homedir } from "os";
import * as yaml from "js-yaml";
import type { AgentInstance, SkillRef, MemoryRef, CronJob, SkillDetail } from "../models/agent.js";
import type { Session, Message } from "../models/session.js";
import type { DashboardEvent } from "../models/event.js";
import { isPidAlive } from "./process-scanner.js";
import type { SqlJsStatic, Database as SqlJsDatabase } from "sql.js";

const HERMES_DIR = join(homedir(), ".hermes");
const SESSIONS_DIR = join(HERMES_DIR, "sessions");
const PROFILES_DIR = join(HERMES_DIR, "profiles");
const SKILLS_DIR = join(HERMES_DIR, "skills");
const LOGS_PATH = join(HERMES_DIR, "logs", "agent.log");
const STATE_DB = join(HERMES_DIR, "state.db");
const HERMES_API = "http://localhost:8642";

type EventHandler = (event: DashboardEvent) => void;

export class HermesCollector {
  private handlers: EventHandler[] = [];
  private watchers: ReturnType<typeof watch>[] = [];
  private pollTimer?: ReturnType<typeof setInterval>;
  private logOffset = 0;
  private db: SqlJsDatabase | null = null;

  onEvent(handler: EventHandler) {
    this.handlers.push(handler);
  }

  private emit(event: DashboardEvent) {
    for (const h of this.handlers) h(event);
  }

  async start() {
    await this.openDb();
    await this.scanProfiles();
    this.watchSessionFiles();
    this.watchLogFile();
    this.startPolling();
  }

  stop() {
    clearInterval(this.pollTimer);
    for (const w of this.watchers) w.close();
    try { this.db?.close(); } catch { /* ignore */ }
  }

  private async openDb() {
    try {
      const initSqlJs = (await import("sql.js")).default;
      const SQL: SqlJsStatic = await initSqlJs();
      const dbBuffer = readFileSync(STATE_DB);
      this.db = new SQL.Database(dbBuffer);
    } catch {
      // SQLite unavailable or DB missing; continue without it
    }
  }

  private async scanProfiles() {
    try {
      const profiles = readdirSync(PROFILES_DIR);
      for (const name of profiles) {
        const profilePath = join(PROFILES_DIR, name);
        const agent = await this.buildAgentFromProfile(name, profilePath);
        if (agent) this.emit({ type: "agent:registered", agent });
      }
    } catch { /* hermes not installed */ }
  }

  private async buildAgentFromProfile(name: string, profilePath: string): Promise<AgentInstance | null> {
    try {
      statSync(profilePath); // ensure it exists
    } catch { return null; }

    // Detect running PID
    let pid: number | undefined;
    let status: AgentInstance["status"] = "static";
    try {
      const pidFile = join(profilePath, "gateway.pid");
      const pidStr = readFileSync(pidFile, "utf8").trim();
      pid = parseInt(pidStr, 10);
      if (pid && isPidAlive(pid)) {
        status = "running";
      } else {
        pid = undefined;
      }
    } catch { /* no pid file */ }

    // Try to detect by process name if no pid file
    if (!pid) {
      try {
        // Check running hermes processes from /proc
        const procs = readdirSync("/proc").filter(d => /^\d+$/.test(d));
        for (const p of procs) {
          try {
            const cmdline = readFileSync(`/proc/${p}/cmdline`, "utf8").replace(/\0/g, " ").trim();
            if (cmdline.includes("hermes") && cmdline.includes(name)) {
              pid = parseInt(p, 10);
              status = "running";
              break;
            }
          } catch { /* skip */ }
        }
      } catch { /* skip proc scan */ }
    }

    const { skills, skillDetails } = this.loadSkills(profilePath);

    // Read SOUL.md
    let soul: string | undefined;
    try {
      soul = readFileSync(join(profilePath, "SOUL.md"), "utf8");
    } catch { /* no SOUL.md */ }

    // Read config.yaml
    let configYaml: string | undefined;
    let personalities: Record<string, string> | undefined;
    let model: string | undefined;
    let provider: string | undefined;
    let toolsets: string[] | undefined;
    let maxTurns: number | undefined;
    try {
      configYaml = readFileSync(join(profilePath, "config.yaml"), "utf8");
      const parsed = yaml.load(configYaml) as Record<string, unknown> | undefined;
      if (parsed && typeof parsed === "object") {
        personalities = parsed.personalities as Record<string, string> | undefined;
        model = parsed.model as string | undefined;
        provider = parsed.provider as string | undefined;
        toolsets = parsed.toolsets as string[] | undefined;
        maxTurns = parsed.max_turns as number | undefined;
      }
    } catch { /* no config.yaml */ }

    // Read memories
    const memories: MemoryRef[] = [];
    try {
      const memDir = join(profilePath, "memories");
      const memFiles = readdirSync(memDir);
      for (const f of memFiles) {
        if (!f.endsWith(".md")) continue;
        const mPath = join(memDir, f);
        try {
          const content = readFileSync(mPath, "utf8");
          memories.push({ name: f.replace(/\.md$/, ""), path: mPath, content });
        } catch { /* skip */ }
      }
    } catch { /* no memories dir */ }

    // Read cron jobs
    const cronJobs: CronJob[] = [];
    try {
      const cronDir = join(profilePath, "cron");
      const cronFiles = readdirSync(cronDir);
      for (const f of cronFiles) {
        cronJobs.push({ name: f, schedule: "unknown", enabled: true });
      }
    } catch { /* no cron dir */ }

    return {
      id: `hermes:${name}`,
      type: "hermes",
      name: `Hermes (${name})`,
      status,
      pid,
      startedAt: undefined,
      updatedAt: Date.now(),
      activeSessions: [],
      skills,
      skillDetails,
      soul,
      configYaml,
      personalities,
      memories,
      cronJobs,
      config: { profile: name, configPath: join(profilePath, "config.yaml") },
    };
  }

  private loadSkills(profilePath: string): { skills: SkillRef[]; skillDetails: SkillDetail[] } {
    const skills: SkillRef[] = [];
    const skillDetails: SkillDetail[] = [];
    const seen = new Set<string>();
    const dirsToTry = [join(profilePath, "skills"), SKILLS_DIR];

    for (const dir of dirsToTry) {
      try {
        const categories = readdirSync(dir);
        for (const cat of categories) {
          if (cat === "DESCRIPTION.md") continue;
          const catPath = join(dir, cat);
          try {
            const entries = readdirSync(catPath);
            for (const entry of entries) {
              if (entry === "DESCRIPTION.md") continue;
              const key = `${cat}/${entry}`;
              if (seen.has(key)) continue;
              seen.add(key);
              const skillPath = join(catPath, entry);
              try {
                const skillMd = join(skillPath, "SKILL.md");
                const descMd = join(skillPath, "DESCRIPTION.md");
                let content = "";
                let usedPath = "";
                try {
                  content = readFileSync(skillMd, "utf8");
                  usedPath = skillMd;
                } catch {
                  content = readFileSync(descMd, "utf8");
                  usedPath = descMd;
                }
                skills.push({ name: entry, category: cat, path: usedPath });
                skillDetails.push({ name: entry, category: cat, path: usedPath, content });
              } catch {
                // Not a skill subdirectory; skip
              }
            }
          } catch { /* skip */ }
        }
      } catch { /* skills dir missing */ }
    }
    return { skills, skillDetails };
  }

  private watchSessionFiles() {
    try {
      const watcher = watch(`${SESSIONS_DIR}/*.json`, { ignoreInitial: false, depth: 0 });
      watcher.on("add", (path) => this.parseSessionFile(path));
      watcher.on("change", (path) => this.parseSessionFile(path));
      this.watchers.push(watcher);
    } catch { /* skip */ }
  }

  private sessionsSeen = new Set<string>();

  private parseSessionFile(path: string) {
    try {
      const raw = JSON.parse(readFileSync(path, "utf8"));
      const sessionId: string = raw.session_id;
      const isNew = !this.sessionsSeen.has(sessionId);
      this.sessionsSeen.add(sessionId);

      const session: Session = {
        id: sessionId,
        agentId: `hermes:unknown`,
        model: raw.model,
        platform: raw.platform,
        status: raw.last_updated ? "completed" : "active",
        startedAt: new Date(raw.session_start).getTime(),
        updatedAt: new Date(raw.last_updated || raw.session_start).getTime(),
        messageCount: raw.message_count ?? (raw.messages?.length ?? 0),
      };

      if (isNew) {
        this.emit({ type: "session:started", session });
      } else {
        this.emit({ type: "session:updated", sessionId, patch: { messageCount: session.messageCount, updatedAt: session.updatedAt } });
      }

      // Emit messages for new session
      if (isNew && Array.isArray(raw.messages)) {
        for (const m of raw.messages) {
          const msg: Message = {
            id: `${sessionId}:${m.timestamp || Math.random()}`,
            sessionId,
            role: m.role === "tool" ? "tool" : m.role,
            content: typeof m.content === "string" ? m.content : JSON.stringify(m.content),
            timestamp: m.timestamp || new Date().toISOString(),
          };
          this.emit({ type: "message:appended", sessionId, message: msg });
        }
      }
    } catch { /* skip malformed */ }
  }

  private watchLogFile() {
    try {
      statSync(LOGS_PATH);
      const watcher = watch(LOGS_PATH, { ignoreInitial: true });
      watcher.on("change", () => this.tailLog());
      this.watchers.push(watcher);
    } catch { /* no log file */ }
  }

  private tailLog() {
    try {
      const stat = statSync(LOGS_PATH);
      if (stat.size <= this.logOffset) return;
      const buf = Buffer.allocUnsafe(stat.size - this.logOffset);
      const fd = openSync(LOGS_PATH, "r");
      readSync(fd, buf, 0, buf.length, this.logOffset);
      closeSync(fd);
      this.logOffset = stat.size;
      const lines = buf.toString("utf8").split("\n").filter(l => l.trim());
      for (const line of lines) {
        const level = line.includes("ERROR") ? "error" : line.includes("WARNING") ? "warn" : "info";
        this.emit({ type: "diagnostic", agentId: "hermes:unknown", level, text: line });
      }
    } catch { /* skip */ }
  }

  private startPolling() {
    this.pollTimer = setInterval(() => this.pollHealth(), 5000);
    this.pollHealth(); // immediate first poll
  }

  private async pollHealth() {
    try {
      const res = await fetch(`${HERMES_API}/health/detailed`, { signal: AbortSignal.timeout(3000) });
      if (!res.ok) return;
      const data = await res.json() as Record<string, unknown>;
      // Update gateway agent status
      this.emit({
        type: "diagnostic",
        agentId: "hermes:researcher",
        level: "info",
        text: `Gateway health: status=${data.status}, active_agents=${data.active_agents ?? 0}`,
      });
    } catch { /* hermes not running or no gateway */ }
  }

  getSessionsFromDb(): Session[] {
    if (!this.db) return [];
    try {
      const stmt = this.db.prepare(
        "SELECT session_id, model, platform, started_at, last_updated, message_count FROM sessions ORDER BY started_at DESC LIMIT 200"
      );
      const sessions: Session[] = [];
      while (stmt.step()) {
        const r = stmt.getAsObject();
        sessions.push({
          id: String(r["session_id"] ?? ""),
          agentId: "hermes:unknown",
          model: r["model"] ? String(r["model"]) : undefined,
          platform: r["platform"] ? String(r["platform"]) : undefined,
          status: "completed" as const,
          startedAt: r["started_at"] ? new Date(String(r["started_at"])).getTime() : Date.now(),
          updatedAt: r["last_updated"] ? new Date(String(r["last_updated"])).getTime() : Date.now(),
          messageCount: Number(r["message_count"] ?? 0),
        });
      }
      stmt.free();
      return sessions;
    } catch { return []; }
  }
}
