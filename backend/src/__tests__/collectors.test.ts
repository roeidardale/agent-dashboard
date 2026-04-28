import { describe, it, expect, vi, beforeEach } from "vitest";
import { ClaudeCollector } from "../collectors/claude-collector.js";
import { HermesCollector } from "../collectors/hermes-collector.js";
import { isPidAlive } from "../collectors/process-scanner.js";

vi.mock("fs", () => {
  return {
    readFileSync: vi.fn(),
    readdirSync: vi.fn(),
    statSync: vi.fn(),
    openSync: vi.fn(),
    readSync: vi.fn(),
    closeSync: vi.fn(),
  };
});

import { readFileSync, readdirSync, statSync } from "fs";

describe("ClaudeCollector", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("parseSessionFile returns agent when file is valid and pid alive", () => {
    vi.mocked(readFileSync).mockImplementation((path: any, _encoding?: any) => {
      const p = path.toString();
      if (p.endsWith("session.json")) {
        return JSON.stringify({
          sessionId: "sess-1",
          pid: 1234,
          status: "busy",
          name: "Claude",
          entrypoint: "cli",
          cwd: "/home/user",
          model: "claude-3",
          version: "1.0",
          startedAt: 1000,
          updatedAt: 2000,
          mcpServers: [{ name: "test" }],
        });
      }
      if (p.includes("/proc/")) {
        return "Name:\tclaude\n";
      }
      throw new Error("ENOENT");
    });
    vi.mocked(statSync).mockImplementation(() => ({ size: 0 } as any));

    const collector = new ClaudeCollector();
    const agent = (collector as any).parseSessionFile("/tmp/session.json");
    expect(agent).not.toBeNull();
    expect(agent.id).toBe("claude-code:sess-1");
    expect(agent.status).toBe("running");
    expect(agent.activeSessions).toEqual(["sess-1"]);
    expect(agent.model).toBe("claude-3");
    expect(agent.mcpServers).toEqual([{ name: "test" }]);
  });

  it("parseSessionFile returns idle when pid alive but not busy", () => {
    vi.mocked(readFileSync).mockImplementation((path: any, _encoding?: any) => {
      const p = path.toString();
      if (p.endsWith("session.json")) {
        return JSON.stringify({ sessionId: "s1", pid: 1234, status: "idle" });
      }
      if (p.includes("/proc/")) {
        return "";
      }
      throw new Error("ENOENT");
    });

    const collector = new ClaudeCollector();
    const agent = (collector as any).parseSessionFile("/tmp/session.json");
    expect(agent!.status).toBe("idle");
  });

  it("parseSessionFile returns stopped when pid is dead", () => {
    vi.mocked(readFileSync).mockImplementation((path: any, _encoding?: any) => {
      const p = path.toString();
      if (p.endsWith("session.json")) {
        return JSON.stringify({ sessionId: "s1", pid: 9999, status: "idle" });
      }
      throw new Error("ENOENT");
    });
    const collector = new ClaudeCollector();
    const agent = (collector as any).parseSessionFile("/tmp/session.json");
    expect(agent!.status).toBe("stopped");
  });

  it("parseSessionFile returns null when file is malformed", () => {
    vi.mocked(readFileSync).mockReturnValue("not-json");
    const collector = new ClaudeCollector();
    const agent = (collector as any).parseSessionFile("/tmp/bad.json");
    expect(agent).toBeNull();
  });

  it("parseSessionFile includes settings and soul when available", () => {
    vi.mocked(readFileSync).mockImplementation((path: any, _encoding?: any) => {
      const p = path.toString();
      if (p.endsWith("session.json")) {
        return JSON.stringify({ sessionId: "s1", pid: 1234, status: "idle", cwd: "/project" });
      }
      if (p.includes("/proc/")) {
        return "";
      }
      if (p.endsWith("settings.json")) {
        return JSON.stringify({ theme: "dark", voice: { enabled: true } });
      }
      if (p === "/project/CLAUDE.md") {
        return "# System Prompt";
      }
      throw new Error("ENOENT");
    });

    const collector = new ClaudeCollector();
    const agent = (collector as any).parseSessionFile("/tmp/session.json");
    expect(agent!.config.theme).toBe("dark");
    expect(agent!.config.voiceEnabled).toBe(true);
    expect(agent!.soul).toBe("# System Prompt");
  });
});

describe("HermesCollector", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loadSkills reads skills from profile and global dirs", () => {
    vi.mocked(readdirSync).mockImplementation((path: any) => {
      const p = path.toString();
      if (p.endsWith("skills")) {
        return ["coding", "writing"] as any;
      }
      if (p.endsWith("coding")) {
        return ["python", "DESCRIPTION.md"] as any;
      }
      if (p.endsWith("writing")) {
        return ["essay", "DESCRIPTION.md"] as any;
      }
      if (p.endsWith("python") || p.endsWith("essay")) {
        return ["SKILL.md"] as any;
      }
      throw new Error("ENOENT");
    });

    vi.mocked(readFileSync).mockImplementation((path: any, _encoding?: any) => {
      if (path.toString().endsWith("SKILL.md")) return "skill content";
      throw new Error("ENOENT");
    });

    const collector = new HermesCollector();
    const result = (collector as any).loadSkills("/profile");
    expect(result.skills).toHaveLength(2);
    expect(result.skillDetails).toHaveLength(2);
    expect(result.skills[0]).toMatchObject({ name: "python", category: "coding" });
    expect(result.skills[1]).toMatchObject({ name: "essay", category: "writing" });
    expect(result.skillDetails[0].content).toBe("skill content");
  });

  it("loadSkills falls back to DESCRIPTION.md when SKILL.md missing", () => {
    vi.mocked(readdirSync).mockImplementation((path: any) => {
      const p = path.toString();
      if (p.endsWith("skills")) return ["cat"] as any;
      if (p.endsWith("cat")) return ["tool"] as any;
      if (p.endsWith("tool")) return ["DESCRIPTION.md"] as any;
      throw new Error("ENOENT");
    });

    vi.mocked(readFileSync).mockImplementation((path: any, _encoding?: any) => {
      if (path.toString().endsWith("DESCRIPTION.md")) return "desc content";
      throw new Error("ENOENT");
    });

    const collector = new HermesCollector();
    const result = (collector as any).loadSkills("/profile");
    expect(result.skills).toHaveLength(1);
    expect(result.skills[0].path).toMatch(/DESCRIPTION\.md$/);
    expect(result.skillDetails[0].content).toBe("desc content");
  });

  it("loadSkills deduplicates by category/name across dirs", () => {
    vi.mocked(readdirSync).mockImplementation((path: any) => {
      const p = path.toString();
      if (p.endsWith("skills")) return ["cat"] as any;
      if (p.endsWith("cat")) return ["tool"] as any;
      if (p.endsWith("tool")) return ["SKILL.md"] as any;
      throw new Error("ENOENT");
    });

    vi.mocked(readFileSync).mockReturnValue("content");
    const collector = new HermesCollector();
    const result = (collector as any).loadSkills("/profile");
    // profile skills and global skills both resolve, but deduped
    expect(result.skills).toHaveLength(1);
    expect(result.skillDetails).toHaveLength(1);
  });

  it("loadSkills skips DESCRIPTION.md at category root", () => {
    vi.mocked(readdirSync).mockImplementation((path: any) => {
      const p = path.toString();
      if (p.endsWith("skills")) return ["cat"] as any;
      if (p.endsWith("cat")) return ["DESCRIPTION.md", "tool"] as any;
      if (p.endsWith("tool")) return ["SKILL.md"] as any;
      throw new Error("ENOENT");
    });

    vi.mocked(readFileSync).mockReturnValue("content");
    const collector = new HermesCollector();
    const result = (collector as any).loadSkills("/profile");
    expect(result.skills).toHaveLength(1);
    expect(result.skills[0].name).toBe("tool");
  });
});

describe("isPidAlive", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns true when /proc/pid/status exists", () => {
    vi.mocked(readFileSync).mockImplementation((path: any) => {
      if (path.toString().includes("/proc/123/")) return "";
      throw new Error("ENOENT");
    });
    expect(isPidAlive(123)).toBe(true);
  });

  it("returns false when /proc/pid/status missing", () => {
    vi.mocked(readFileSync).mockImplementation(() => {
      throw new Error("ENOENT");
    });
    expect(isPidAlive(999)).toBe(false);
  });

  it("returns false for pid 0", () => {
    vi.mocked(readFileSync).mockImplementation(() => {
      throw new Error("ENOENT");
    });
    expect(isPidAlive(0)).toBe(false);
  });
});
