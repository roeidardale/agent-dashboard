import type { FastifyInstance } from "fastify";
import type { Registry } from "../registry.js";

export function registerAgentRoutes(app: FastifyInstance, registry: Registry) {
  app.get("/api/agents", async () => {
    return { agents: registry.getAgents() };
  });

  app.get<{ Params: { id: string } }>("/api/agents/:id", async (req, reply) => {
    const agent = registry.getAgent(decodeURIComponent(req.params.id));
    if (!agent) return reply.status(404).send({ error: "Not found" });
    return { agent };
  });
}
