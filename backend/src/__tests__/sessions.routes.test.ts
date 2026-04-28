import { describe, it, expect } from "vitest";
import Fastify from "fastify";
import { registerSessionRoutes } from "../routes/sessions.js";
import { Registry } from "../registry.js";
import type { Session, Message } from "../models/session.js";

function makeSession(overrides: Partial<Session> = {}): Session {
  return {
    id: "s1",
    agentId: "a1",
    status: "active",
    startedAt: 1,
    updatedAt: 1,
    messageCount: 0,
    ...overrides,
  };
}

function makeMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: "m1",
    sessionId: "s1",
    role: "user",
    content: "hi",
    timestamp: "2024-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("Session Routes", () => {
  function buildApp() {
    const app = Fastify();
    const registry = new Registry();
    registerSessionRoutes(app, registry);
    return { app, registry };
  }

  it("GET /api/sessions returns sessions", async () => {
    const { app, registry } = buildApp();
    registry.handleEvent({ type: "session:started", session: makeSession() });
    const res = await app.inject({ method: "GET", url: "/api/sessions" });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).sessions).toHaveLength(1);
  });

  it("GET /api/sessions filters by agentId", async () => {
    const { app, registry } = buildApp();
    registry.handleEvent({ type: "session:started", session: makeSession({ id: "s1", agentId: "a1" }) });
    registry.handleEvent({ type: "session:started", session: makeSession({ id: "s2", agentId: "a2" }) });
    const res = await app.inject({ method: "GET", url: "/api/sessions?agentId=a1" });
    const body = JSON.parse(res.body);
    expect(body.sessions).toHaveLength(1);
    expect(body.sessions[0].id).toBe("s1");
  });

  it("GET /api/sessions filters by status", async () => {
    const { app, registry } = buildApp();
    registry.handleEvent({ type: "session:started", session: makeSession({ id: "s1", status: "active" }) });
    registry.handleEvent({ type: "session:started", session: makeSession({ id: "s2", status: "completed" }) });
    const res = await app.inject({ method: "GET", url: "/api/sessions?status=completed" });
    const body = JSON.parse(res.body);
    expect(body.sessions).toHaveLength(1);
    expect(body.sessions[0].id).toBe("s2");
  });

  it("GET /api/sessions/:id returns 404 for missing", async () => {
    const { app } = buildApp();
    const res = await app.inject({ method: "GET", url: "/api/sessions/nope" });
    expect(res.statusCode).toBe(404);
    expect(JSON.parse(res.body).error).toBe("Not found");
  });

  it("GET /api/sessions/:id returns session", async () => {
    const { app, registry } = buildApp();
    registry.handleEvent({ type: "session:started", session: makeSession({ id: "sess-1" }) });
    const res = await app.inject({ method: "GET", url: "/api/sessions/sess-1" });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).session.id).toBe("sess-1");
  });

  it("GET /api/sessions/:id/messages returns 404 for missing session", async () => {
    const { app } = buildApp();
    const res = await app.inject({ method: "GET", url: "/api/sessions/nope/messages" });
    expect(res.statusCode).toBe(404);
  });

  it("GET /api/sessions/:id/messages returns messages", async () => {
    const { app, registry } = buildApp();
    registry.handleEvent({ type: "session:started", session: makeSession() });
    registry.handleEvent({ type: "message:appended", sessionId: "s1", message: makeMessage() });
    const res = await app.inject({ method: "GET", url: "/api/sessions/s1/messages" });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).messages).toHaveLength(1);
  });

  it("GET /api/sessions/:id/messages respects limit", async () => {
    const { app, registry } = buildApp();
    registry.handleEvent({ type: "session:started", session: makeSession() });
    for (let i = 0; i < 5; i++) {
      registry.handleEvent({ type: "message:appended", sessionId: "s1", message: makeMessage({ id: `m${i}` }) });
    }
    const res = await app.inject({ method: "GET", url: "/api/sessions/s1/messages?limit=2" });
    const body = JSON.parse(res.body);
    expect(body.messages).toHaveLength(2);
    expect(body.messages[0].id).toBe("m3");
    expect(body.messages[1].id).toBe("m4");
  });

  it("GET /api/sessions/:id/messages respects after cursor", async () => {
    const { app, registry } = buildApp();
    registry.handleEvent({ type: "session:started", session: makeSession() });
    for (let i = 0; i < 5; i++) {
      registry.handleEvent({ type: "message:appended", sessionId: "s1", message: makeMessage({ id: `m${i}` }) });
    }
    const res = await app.inject({ method: "GET", url: "/api/sessions/s1/messages?after=m1&limit=10" });
    const body = JSON.parse(res.body);
    expect(body.messages).toHaveLength(3);
    expect(body.messages[0].id).toBe("m2");
  });
});
