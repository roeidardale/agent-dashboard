import { describe, it, expect } from "vitest";
import Fastify from "fastify";
import { registerAgentRoutes } from "../routes/agents.js";
import { Registry } from "../registry.js";
import type { AgentInstance } from "../models/agent.js";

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

describe("Agent Routes", () => {
  function buildApp() {
    const app = Fastify();
    const registry = new Registry();
    registerAgentRoutes(app, registry);
    return { app, registry };
  }

  it("GET /api/agents returns agents array", async () => {
    const { app, registry } = buildApp();
    registry.handleEvent({ type: "agent:registered", agent: makeAgent() });
    const res = await app.inject({ method: "GET", url: "/api/agents" });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.agents).toHaveLength(1);
    expect(body.agents[0].id).toBe("agent-1");
  });

  it("GET /api/agents returns empty array when no agents", async () => {
    const { app } = buildApp();
    const res = await app.inject({ method: "GET", url: "/api/agents" });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).agents).toEqual([]);
  });

  it("GET /api/agents/:id returns 404 for missing agent", async () => {
    const { app } = buildApp();
    const res = await app.inject({ method: "GET", url: "/api/agents/missing" });
    expect(res.statusCode).toBe(404);
    expect(JSON.parse(res.body).error).toBe("Not found");
  });

  it("GET /api/agents/:id returns 200 with agent for existing", async () => {
    const { app, registry } = buildApp();
    registry.handleEvent({ type: "agent:registered", agent: makeAgent({ id: "my-agent" }) });
    const res = await app.inject({ method: "GET", url: "/api/agents/my-agent" });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).agent.id).toBe("my-agent");
  });

  it("GET /api/agents/:id decodes URL-encoded id", async () => {
    const { app, registry } = buildApp();
    registry.handleEvent({ type: "agent:registered", agent: makeAgent({ id: "agent with spaces" }) });
    const res = await app.inject({ method: "GET", url: "/api/agents/agent%20with%20spaces" });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).agent.id).toBe("agent with spaces");
  });
});
