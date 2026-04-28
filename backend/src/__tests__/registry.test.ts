import { describe, it, expect } from "vitest";
import { Registry } from "../registry.js";
import type { AgentInstance } from "../models/agent.js";
import type { Session, Message } from "../models/session.js";

function makeAgent(overrides: Partial<AgentInstance> = {}): AgentInstance {
  return {
    id: "agent-1",
    type: "hermes",
    name: "Test Agent",
    status: "idle",
    activeSessions: [],
    ...overrides,
  };
}

function makeSession(overrides: Partial<Session> = {}): Session {
  return {
    id: "session-1",
    agentId: "agent-1",
    status: "active",
    startedAt: Date.now(),
    updatedAt: Date.now(),
    messageCount: 0,
    ...overrides,
  };
}

function makeMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: "msg-1",
    sessionId: "session-1",
    role: "user",
    content: "hello",
    timestamp: new Date().toISOString(),
    ...overrides,
  };
}

describe("Registry", () => {
  it("registers a new agent on agent:registered", () => {
    const registry = new Registry();
    const agent = makeAgent();
    registry.handleEvent({ type: "agent:registered", agent });
    expect(registry.getAgent("agent-1")).toEqual(agent);
    expect(registry.getAgents()).toHaveLength(1);
  });

  it("merges agent:registered for existing agent and preserves optional fields", () => {
    const registry = new Registry();
    const original: AgentInstance = {
      ...makeAgent(),
      soul: "original-soul",
      configYaml: "original-yaml",
      skillDetails: [{ name: "skill1", category: "cat", path: "/path", content: "content" }],
      personalities: { default: "friendly" },
      memories: [{ name: "mem1", path: "/mem" }],
      cronJobs: [{ name: "job1", schedule: "* * * * *", enabled: true }],
    };
    registry.handleEvent({ type: "agent:registered", agent: original });

    const update: AgentInstance = {
      ...makeAgent(),
      name: "Updated Agent",
      soul: undefined,
      configYaml: undefined,
      skillDetails: undefined,
      personalities: undefined,
      memories: undefined,
      cronJobs: undefined,
    };

    const events: any[] = [];
    registry.onEvent((e) => events.push(e));

    registry.handleEvent({ type: "agent:registered", agent: update });

    const merged = registry.getAgent("agent-1")!;
    expect(merged.name).toBe("Updated Agent");
    expect(merged.soul).toBe("original-soul");
    expect(merged.configYaml).toBe("original-yaml");
    expect(merged.skillDetails).toEqual(original.skillDetails);
    expect(merged.personalities).toEqual(original.personalities);
    expect(merged.memories).toEqual(original.memories);
    expect(merged.cronJobs).toEqual(original.cronJobs);
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("agent:updated");
  });

  it("merges agent:updated and preserves existing fields when not provided", () => {
    const registry = new Registry();
    const original = makeAgent({
      soul: "soul",
      configYaml: "yaml",
      skillDetails: [{ name: "s", category: "c", path: "/p", content: "x" }],
      personalities: { a: "b" },
      memories: [{ name: "m", path: "/m" }],
      cronJobs: [{ name: "j", schedule: "0 0 * * *", enabled: false }],
    });
    registry.handleEvent({ type: "agent:registered", agent: original });

    const update = makeAgent({ name: "New Name" });

    registry.handleEvent({ type: "agent:updated", agent: update });

    const merged = registry.getAgent("agent-1")!;
    expect(merged.name).toBe("New Name");
    expect(merged.soul).toBe("soul");
    expect(merged.configYaml).toBe("yaml");
    expect(merged.skillDetails).toEqual(original.skillDetails);
    expect(merged.personalities).toEqual(original.personalities);
    expect(merged.memories).toEqual(original.memories);
    expect(merged.cronJobs).toEqual(original.cronJobs);
  });

  it("changes agent status on agent:status-changed", () => {
    const registry = new Registry();
    const agent = makeAgent({ status: "idle" });
    registry.handleEvent({ type: "agent:registered", agent });

    const events: any[] = [];
    registry.onEvent((e) => events.push(e));

    registry.handleEvent({ type: "agent:status-changed", agentId: "agent-1", status: "running" });
    expect(registry.getAgent("agent-1")!.status).toBe("running");
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("agent:status-changed");
  });

  it("ignores agent:status-changed for unknown agent", () => {
    const registry = new Registry();
    const events: any[] = [];
    registry.onEvent((e) => events.push(e));
    registry.handleEvent({ type: "agent:status-changed", agentId: "unknown", status: "running" });
    expect(events).toHaveLength(0);
  });

  it("starts a session and links to agent", () => {
    const registry = new Registry();
    const agent = makeAgent();
    registry.handleEvent({ type: "agent:registered", agent });
    const session = makeSession();
    registry.handleEvent({ type: "session:started", session });
    expect(registry.getSession("session-1")).toEqual(session);
    expect(registry.getSessions("agent-1")).toEqual([session]);
    expect(registry.getAgent("agent-1")!.activeSessions).toContain("session-1");
  });

  it("does not duplicate session:started", () => {
    const registry = new Registry();
    const session = makeSession();
    registry.handleEvent({ type: "session:started", session });
    registry.handleEvent({ type: "session:started", session });
    expect(registry.getSessions()).toHaveLength(1);
  });

  it("updates session on session:updated", () => {
    const registry = new Registry();
    const session = makeSession({ title: "Old" });
    registry.handleEvent({ type: "session:started", session });
    registry.handleEvent({ type: "session:updated", sessionId: "session-1", patch: { title: "New" } });
    expect(registry.getSession("session-1")!.title).toBe("New");
  });

  it("ignores session:updated for unknown session", () => {
    const registry = new Registry();
    const events: any[] = [];
    registry.onEvent((e) => events.push(e));
    registry.handleEvent({ type: "session:updated", sessionId: "unknown", patch: { title: "New" } });
    expect(registry.getSessions()).toHaveLength(0);
    expect(events).toHaveLength(0);
  });

  it("appends message and updates session counters", () => {
    const registry = new Registry();
    const session = makeSession();
    registry.handleEvent({ type: "session:started", session });
    const msg = makeMessage({ model: "gpt-4" });
    registry.handleEvent({ type: "message:appended", sessionId: "session-1", message: msg });
    expect(registry.getMessages("session-1")).toEqual([msg]);
    const updatedSession = registry.getSession("session-1")!;
    expect(updatedSession.messageCount).toBe(1);
    expect(updatedSession.model).toBe("gpt-4");
  });

  it("limits messages to last 500", () => {
    const registry = new Registry();
    const session = makeSession();
    registry.handleEvent({ type: "session:started", session });
    for (let i = 0; i < 510; i++) {
      registry.handleEvent({
        type: "message:appended",
        sessionId: "session-1",
        message: makeMessage({ id: `msg-${i}` }),
      });
    }
    const msgs = registry.getMessages("session-1");
    expect(msgs).toHaveLength(500);
    expect(msgs[0].id).toBe("msg-10");
  });

  it("getMessages with after returns messages after given id", () => {
    const registry = new Registry();
    const session = makeSession();
    registry.handleEvent({ type: "session:started", session });
    for (let i = 0; i < 5; i++) {
      registry.handleEvent({
        type: "message:appended",
        sessionId: "session-1",
        message: makeMessage({ id: `msg-${i}` }),
      });
    }
    expect(registry.getMessages("session-1", "msg-1")).toHaveLength(3);
    expect(registry.getMessages("session-1", "msg-1")[0].id).toBe("msg-2");
  });

  it("getMessages with after returns all when id not found", () => {
    const registry = new Registry();
    const session = makeSession();
    registry.handleEvent({ type: "session:started", session });
    registry.handleEvent({ type: "message:appended", sessionId: "session-1", message: makeMessage({ id: "a" }) });
    expect(registry.getMessages("session-1", "missing")).toHaveLength(1);
  });

  it("snapshot returns agents and sessions", () => {
    const registry = new Registry();
    const agent = makeAgent();
    const session = makeSession();
    registry.handleEvent({ type: "agent:registered", agent });
    registry.handleEvent({ type: "session:started", session });
    expect(registry.snapshot()).toEqual({ agents: [agent], sessions: [session] });
  });

  it("getSessions without agentId returns all", () => {
    const registry = new Registry();
    registry.handleEvent({ type: "session:started", session: makeSession({ id: "s1", agentId: "a1" }) });
    registry.handleEvent({ type: "session:started", session: makeSession({ id: "s2", agentId: "a2" }) });
    expect(registry.getSessions()).toHaveLength(2);
  });
});
