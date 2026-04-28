import { watch } from "chokidar";
import { readFileSync, readdirSync, statSync, openSync, readSync, closeSync } from "fs";
import { join, basename } from "path";
import { homedir } from "os";
import type { AgentInstance } from "../models/agent.js";
import type { Session, Message, ToolCall } from "../models/session.js";
import type { DashboardEvent } from "../models/event.js";
import { isPidAlive } from "./process-scanner.js";

const CLAUDE_DIR = join(homedir(), ".claude");
const SESSIONS_DIR = join(CLAUDE_DIR, "sessions");
const PROJECTS_DIR = join(CLAUDE_DIR, "projects");

type EventHandler = (event: DashboardEvent) => void;

interface FileOffset {
  size: number;
}

export class ClaudeCollector {
  private handlers: EventHandler[] = [];
  private offsets = new Map<string, FileOffset>();
  private watchers: ReturnType<typeof watch>[] = [];

  onEvent(handler: EventHandler) {
    this.handlers.push(handler);
  }

  private emit(event: DashboardEvent) {
    for (const h of this.handlers) h(event);
  }

  start() {
    this.scanExistingSessions();
    this.watchSessionFiles();
    this.watchJSONLFiles();
  }

  stop() {
    for (const w of this.watchers) w.close();
  }

  private readClaudeSettings(): { voiceEnabled?: boolean; theme?: string; effortLevel?: string; raw?: string } {
    const settings: Record<string, unknown> = {};
    const parts: string[] = [];
    for (const file of ["settings.json", "settings.local.json"]) {
      const path = join(CLAUDE_DIR, file);
      try {
        const content = readFileSync(path, "utf8");
        parts.push(content);
        Object.assign(settings, JSON.parse(content));
      } catch { /* ignore missing */ }
    }
    const voice = settings.voice as Record<string, unknown> | undefined;
    return {
      voiceEnabled: voice?.enabled as boolean | undefined,
      theme: settings.theme as string | undefined,
      effortLevel: settings.effortLevel as string | undefined,
      raw: parts.length ? parts.join("\n") : undefined,
    };
  }

  private findClaudeMd(cwd?: string): string | undefined {
    const sources: string[] = [];
    try {
      sources.push(readFileSync(join(CLAUDE_DIR, "CLAUDE.md"), "utf8"));
    } catch { /* ignore */ }
    if (cwd) {
      const encoded = cwd.replace(/\//g, "-");
      try {
        sources.push(readFileSync(join(CLAUDE_DIR, "projects", encoded, "CLAUDE.md"), "utf8"));
      } catch { /* ignore */ }
      try {
        sources.push(readFileSync(join(cwd, "CLAUDE.md"), "utf8"));
      } catch { /* ignore */ }
    }
    return sources.length ? sources.join("\n\n") : undefined;
  }

  private parseSessionFile(path: string): AgentInstance | null {
    try {
      const raw = JSON.parse(readFileSync(path, "utf8"));
      const pid: number = raw.pid;
      const alive = isPidAlive(pid);
      const status = alive ? (raw.status === "busy" ? "running" : "idle") : "stopped";
      const settings = this.readClaudeSettings();
      const soul = this.findClaudeMd(raw.cwd);
      return {
        id: `claude-code:${raw.sessionId}`,
        type: "claude-code",
        name: raw.name || `Claude Code (${raw.entrypoint || "cli"})`,
        status,
        pid,
        version: raw.version,
        cwd: raw.cwd,
        model: raw.model,
        mcpServers: raw.mcpServers,
        startedAt: raw.startedAt,
        updatedAt: raw.updatedAt,
        activeSessions: [raw.sessionId],
        config: {
          kind: raw.kind,
          entrypoint: raw.entrypoint,
          permissionMode: raw.permissionMode,
          voiceEnabled: settings.voiceEnabled,
          theme: settings.theme,
          effortLevel: settings.effortLevel,
        },
        soul,
        configYaml: settings.raw,
        personalities: undefined,
        memories: undefined,
        skillDetails: undefined,
      };
    } catch {
      return null;
    }
  }

  private scanExistingSessions() {
    try {
      const files = readdirSync(SESSIONS_DIR);
      for (const f of files) {
        if (!f.endsWith(".json")) continue;
        const agent = this.parseSessionFile(join(SESSIONS_DIR, f));
        if (agent) this.emit({ type: "agent:registered", agent });
      }
    } catch { /* sessions dir may not exist */ }

    // Also enumerate static sessions from projects dir
    this.scanProjectSessions();
  }

  private scanProjectSessions() {
    try {
      const projects = readdirSync(PROJECTS_DIR);
      for (const proj of projects) {
        const projPath = join(PROJECTS_DIR, proj);
        try {
          const files = readdirSync(projPath).filter(f => f.endsWith(".jsonl"));
          for (const f of files) {
            const sessionId = basename(f, ".jsonl");
            // Will be picked up by JSONL watcher; just initialize offset tracking
            const fullPath = join(projPath, f);
            if (!this.offsets.has(fullPath)) {
              try {
                this.offsets.set(fullPath, { size: 0 });
                this.readNewJSONLLines(fullPath, sessionId);
              } catch { /* skip */ }
            }
          }
        } catch { /* skip project */ }
      }
    } catch { /* projects dir may not exist */ }
  }

  private watchSessionFiles() {
    const watcher = watch(SESSIONS_DIR, { ignoreInitial: true, depth: 0 });
    watcher.on("add", (path) => {
      if (!path.endsWith(".json")) return;
      const agent = this.parseSessionFile(path);
      if (agent) this.emit({ type: "agent:registered", agent });
    });
    watcher.on("change", (path) => {
      if (!path.endsWith(".json")) return;
      const agent = this.parseSessionFile(path);
      if (agent) this.emit({ type: "agent:updated", agent });
    });
    watcher.on("unlink", (_path) => {
      // Session file removed = Claude Code process exited. Re-scan to emit updated status.
      // Any agents whose PID is no longer alive will emit status=stopped.
      try {
        const files = readdirSync(SESSIONS_DIR).filter(f => f.endsWith(".json"));
        for (const f of files) {
          const agent = this.parseSessionFile(join(SESSIONS_DIR, f));
          if (agent) this.emit({ type: "agent:updated", agent });
        }
      } catch { /* sessions dir gone */ }
    });
    this.watchers.push(watcher);
  }

  private watchJSONLFiles() {
    const watcher = watch(`${PROJECTS_DIR}/**/*.jsonl`, {
      ignoreInitial: false,
      depth: 2,
      persistent: true,
    });
    watcher.on("add", (path) => {
      const sessionId = basename(path, ".jsonl");
      if (!this.offsets.has(path)) {
        this.offsets.set(path, { size: 0 });
        this.readNewJSONLLines(path, sessionId);
      }
    });
    watcher.on("change", (path) => {
      const sessionId = basename(path, ".jsonl");
      this.readNewJSONLLines(path, sessionId);
    });
    this.watchers.push(watcher);
  }

  private readNewJSONLLines(filePath: string, sessionId: string) {
    try {
      const stat = statSync(filePath);
      const offset = this.offsets.get(filePath) ?? { size: 0 };
      if (stat.size <= offset.size) return;

      const buf = Buffer.allocUnsafe(stat.size - offset.size);
      const fd = openSync(filePath, "r");
      readSync(fd, buf, 0, buf.length, offset.size);
      closeSync(fd);

      this.offsets.set(filePath, { size: stat.size });

      const text = buf.toString("utf8");
      const lines = text.split("\n").filter(l => l.trim());

      for (const line of lines) {
        try {
          const entry = JSON.parse(line);
          this.processJSONLEntry(entry, sessionId);
        } catch { /* malformed line */ }
      }
    } catch { /* file gone or unreadable */ }
  }

  private processJSONLEntry(entry: Record<string, unknown>, sessionId: string) {
    const type = entry.type as string;

    if (type === "user") {
      const msg = entry.message as Record<string, unknown> | undefined;
      const content = this.extractTextContent(msg?.content ?? entry.content);
      const message: Message = {
        id: (entry.uuid as string) || String(Date.now()),
        sessionId,
        role: "user",
        content,
        timestamp: (entry.timestamp as string) || new Date().toISOString(),
        parentId: entry.parentUuid as string | undefined,
      };
      this.ensureSession(sessionId, entry);
      this.emit({ type: "message:appended", sessionId, message });

    } else if (type === "assistant") {
      const msg = entry.message as Record<string, unknown> | undefined;
      const content = this.extractTextContent(msg?.content ?? entry.content);
      const toolCalls = this.extractToolCalls(msg?.content);
      const usage = (msg?.usage as Record<string, unknown>) ?? {};
      const message: Message = {
        id: (entry.uuid as string) || String(Date.now()),
        sessionId,
        role: "assistant",
        content,
        timestamp: (entry.timestamp as string) || new Date().toISOString(),
        parentId: entry.parentUuid as string | undefined,
        model: msg?.model as string | undefined,
        toolCalls: toolCalls.length ? toolCalls : undefined,
        tokens: {
          input: (usage.input_tokens as number) ?? 0,
          output: (usage.output_tokens as number) ?? 0,
          cacheRead: (usage.cache_read_input_tokens as number) ?? 0,
          cacheWrite: (usage.cache_creation_input_tokens as number) ?? 0,
        },
      };
      this.ensureSession(sessionId, entry);
      this.emit({ type: "message:appended", sessionId, message });

      for (const tc of toolCalls) {
        this.emit({ type: "tool:started", sessionId, toolCall: tc });
      }
    }
  }

  private sessionsSeen = new Set<string>();

  private ensureSession(sessionId: string, entry: Record<string, unknown>) {
    if (this.sessionsSeen.has(sessionId)) return;
    this.sessionsSeen.add(sessionId);

    const session: Session = {
      id: sessionId,
      agentId: `claude-code:${sessionId}`,
      cwd: entry.cwd as string | undefined,
      status: "active",
      startedAt: Date.now(),
      updatedAt: Date.now(),
      messageCount: 0,
    };
    this.emit({ type: "session:started", session });
  }

  private extractTextContent(content: unknown): string {
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
      return content
        .filter((b: Record<string, unknown>) => b.type === "text")
        .map((b: Record<string, unknown>) => b.text as string)
        .join("\n");
    }
    return "";
  }

  private extractToolCalls(content: unknown): ToolCall[] {
    if (!Array.isArray(content)) return [];
    return content
      .filter((b: Record<string, unknown>) => b.type === "tool_use")
      .map((b: Record<string, unknown>) => ({
        id: b.id as string,
        name: b.name as string,
        input: (b.input as Record<string, unknown>) ?? {},
        startedAt: Date.now(),
      }));
  }

  getStaticSessions(): Session[] {
    const sessions: Session[] = [];
    try {
      const projects = readdirSync(PROJECTS_DIR);
      for (const proj of projects) {
        const projPath = join(PROJECTS_DIR, proj);
        try {
          const files = readdirSync(projPath).filter(f => f.endsWith(".jsonl"));
          for (const f of files) {
            const sessionId = basename(f, ".jsonl");
            const stat = statSync(join(projPath, f));
            sessions.push({
              id: sessionId,
              agentId: `claude-code:${sessionId}`,
              cwd: proj.replace(/-/g, "/").replace(/^\//, "/"),
              status: "completed",
              startedAt: stat.birthtimeMs,
              updatedAt: stat.mtimeMs,
              messageCount: 0,
            });
          }
        } catch { /* skip */ }
      }
    } catch { /* skip */ }
    return sessions;
  }
}
