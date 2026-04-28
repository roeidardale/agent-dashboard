import type { FastifyInstance } from "fastify";
import type { Registry } from "../registry.js";

export function registerSessionRoutes(app: FastifyInstance, registry: Registry) {
  app.get<{ Querystring: { agentId?: string; status?: string } }>("/api/sessions", async (req) => {
    const { agentId, status } = req.query;
    let sessions = registry.getSessions(agentId);
    if (status) sessions = sessions.filter(s => s.status === status);
    return { sessions };
  });

  app.get<{ Params: { id: string } }>("/api/sessions/:id", async (req, reply) => {
    const session = registry.getSession(decodeURIComponent(req.params.id));
    if (!session) return reply.status(404).send({ error: "Not found" });
    return { session };
  });

  app.get<{ Params: { id: string }; Querystring: { after?: string; limit?: string } }>(
    "/api/sessions/:id/messages",
    async (req, reply) => {
      const session = registry.getSession(decodeURIComponent(req.params.id));
      if (!session) return reply.status(404).send({ error: "Not found" });
      const limit = parseInt(req.query.limit ?? "100", 10);
      const messages = registry.getMessages(req.params.id, req.query.after).slice(-limit);
      return { messages };
    }
  );
}
