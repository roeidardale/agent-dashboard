import { describe, it, expect, beforeEach } from "vitest";
import { useDashboard } from "../store/dashboard";
import type { AgentInstance, Session, Message } from "../types";

function resetStore() {
  useDashboard.setState({
    agents: [],
    sessions: [],
    messages: {},
    connected: false,
    recentEvents: [],
  });
}

function makeAgent(partial: Partial<AgentInstance> & { id: string }): AgentInstance {
  return {
    type: "hermes",
    name: "Agent",
    status: "idle",
    activeSessions: [],
    ...partial,
  };
}

function makeSession(partial: Partial<Session> & { id: string; agentId: string }): Session {
  return {
    title: "Session",
    status: "active",
    startedAt: Date.now(),
    updatedAt: Date.now(),
    messageCount: 0,
    ...partial,
  };
}

function makeMessage(partial: Partial<Message> & { id: string; sessionId: string }): Message {
  return {
    role: "user",
    content: "Hello",
    timestamp: new Date().toISOString(),
    ...partial,
  };
}

describe("Dashboard Store", () => {
  beforeEach(() => {
    resetStore();
  });

  it("applies snapshot and merges agents/sessions", () => {
    const existingAgent = makeAgent({ id: "a1", name: "Existing" });
    const newAgent = makeAgent({ id: "a2", name: "New" });
    const existingSession = makeSession({ id: "s1", agentId: "a1" });
    const newSession = makeSession({ id: "s2", agentId: "a2" });

    useDashboard.setState({ agents: [existingAgent], sessions: [existingSession] });

    useDashboard.getState().applyEvent({
      type: "snapshot",
      agents: [newAgent],
      sessions: [newSession],
    });

    const state = useDashboard.getState();
    expect(state.agents).toHaveLength(2);
    expect(state.agents.find((a) => a.id === "a1")?.name).toBe("Existing");
    expect(state.agents.find((a) => a.id === "a2")?.name).toBe("New");
    expect(state.sessions).toHaveLength(2);
    expect(state.sessions.find((s) => s.id === "s1")).toBeDefined();
    expect(state.sessions.find((s) => s.id === "s2")).toBeDefined();
  });

  it("applies agent:registered", () => {
    const agent = makeAgent({ id: "a1", name: "Registered" });
    useDashboard.getState().applyEvent({ type: "agent:registered", agent });
    expect(useDashboard.getState().agents).toHaveLength(1);
    expect(useDashboard.getState().getAgent("a1")?.name).toBe("Registered");
  });

  it("applies agent:updated", () => {
    const agent = makeAgent({ id: "a1", name: "Original" });
    useDashboard.setState({ agents: [agent] });

    const updated = makeAgent({ id: "a1", name: "Updated", status: "running" });
    useDashboard.getState().applyEvent({ type: "agent:updated", agent: updated });

    expect(useDashboard.getState().getAgent("a1")?.name).toBe("Updated");
    expect(useDashboard.getState().getAgent("a1")?.status).toBe("running");
  });

  it("applies agent:status-changed", () => {
    const agent = makeAgent({ id: "a1", status: "idle" });
    useDashboard.setState({ agents: [agent] });

    useDashboard.getState().applyEvent({ type: "agent:status-changed", agentId: "a1", status: "running" });

    expect(useDashboard.getState().getAgent("a1")?.status).toBe("running");
  });

  it("applies session:started", () => {
    const session = makeSession({ id: "s1", agentId: "a1" });
    useDashboard.getState().applyEvent({ type: "session:started", session });

    const state = useDashboard.getState();
    expect(state.sessions).toHaveLength(1);
    expect(state.getSession("s1")?.id).toBe("s1");
    expect(state.getMessages("s1")).toEqual([]);
  });

  it("applies session:updated", () => {
    const session = makeSession({ id: "s1", agentId: "a1", title: "Old" });
    useDashboard.setState({ sessions: [session] });

    useDashboard.getState().applyEvent({
      type: "session:updated",
      sessionId: "s1",
      patch: { title: "New" },
    });

    expect(useDashboard.getState().getSession("s1")?.title).toBe("New");
  });

  it("applies message:appended", () => {
    const session = makeSession({ id: "s1", agentId: "a1", messageCount: 0 });
    useDashboard.setState({ sessions: [session] });

    const msg = makeMessage({ id: "m1", sessionId: "s1", content: "Hi" });
    useDashboard.getState().applyEvent({ type: "message:appended", sessionId: "s1", message: msg });

    const state = useDashboard.getState();
    expect(state.getSession("s1")?.messageCount).toBe(1);
    expect(state.getMessages("s1")).toHaveLength(1);
    expect(state.getMessages("s1")[0].content).toBe("Hi");
  });

  it("limits messages to last 500", () => {
    const session = makeSession({ id: "s1", agentId: "a1", messageCount: 0 });
    useDashboard.setState({ sessions: [session] });

    const state = useDashboard.getState();
    for (let i = 0; i < 502; i++) {
      state.applyEvent({
        type: "message:appended",
        sessionId: "s1",
        message: makeMessage({ id: `m${i}`, sessionId: "s1", content: String(i) }),
      });
    }

    const msgs = useDashboard.getState().getMessages("s1");
    expect(msgs).toHaveLength(500);
    expect(msgs[0].content).toBe("2");
    expect(msgs[499].content).toBe("501");
  });

  it("getSessionsForAgent returns sessions for agent", () => {
    const s1 = makeSession({ id: "s1", agentId: "a1" });
    const s2 = makeSession({ id: "s2", agentId: "a1" });
    const s3 = makeSession({ id: "s3", agentId: "a2" });
    useDashboard.setState({ sessions: [s1, s2, s3] });

    expect(useDashboard.getState().getSessionsForAgent("a1")).toHaveLength(2);
    expect(useDashboard.getState().getSessionsForAgent("a2")).toHaveLength(1);
    expect(useDashboard.getState().getSessionsForAgent("a3")).toHaveLength(0);
  });

  it("preserves agent fields like soul, configYaml, skillDetails through updates", () => {
    const agent = makeAgent({
      id: "a1",
      soul: "Soul line 1\nSoul line 2",
      configYaml: "key: value",
      skillDetails: [{ name: "sk1", category: "c1", path: "/p1", content: "content" }],
    });
    useDashboard.setState({ agents: [agent] });

    useDashboard.getState().applyEvent({ type: "agent:status-changed", agentId: "a1", status: "running" });

    const updated = useDashboard.getState().getAgent("a1");
    expect(updated?.soul).toBe("Soul line 1\nSoul line 2");
    expect(updated?.configYaml).toBe("key: value");
    expect(updated?.skillDetails).toEqual([{ name: "sk1", category: "c1", path: "/p1", content: "content" }]);
  });
});
