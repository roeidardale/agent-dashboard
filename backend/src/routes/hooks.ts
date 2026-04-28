import type { FastifyInstance } from "fastify";
import type { Registry } from "../registry.js";

interface HookBody {
  hook_event_name: string;
  session_id?: string;
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  tool_response?: unknown;
  agent_id?: string;
  agent_type?: string;
}

export function registerHookRoutes(app: FastifyInstance, registry: Registry) {
  app.post<{ Body: HookBody }>("/internal/hook", async (req, reply) => {
    // Only accept from loopback
    const ip = req.ip;
    if (ip !== "127.0.0.1" && ip !== "::1" && ip !== "::ffff:127.0.0.1") {
      return reply.status(403).send({ error: "Forbidden" });
    }

    const { hook_event_name, session_id, tool_name, tool_input, tool_response } = req.body;

    if (hook_event_name === "PostToolUse" && session_id && tool_name) {
      registry.handleEvent({
        type: "tool:completed",
        sessionId: session_id,
        toolCallId: tool_name,
        result: tool_response,
      });
    }

    return { ok: true };
  });
}
