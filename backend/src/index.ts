import Fastify from "fastify";
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import { Registry } from "./registry.js";
import { ClaudeCollector } from "./collectors/claude-collector.js";
import { HermesCollector } from "./collectors/hermes-collector.js";
import { WsHub } from "./ws/hub.js";
import { registerAgentRoutes } from "./routes/agents.js";
import { registerSessionRoutes } from "./routes/sessions.js";
import { registerDiagramRoutes } from "./routes/diagram.js";
import { registerHookRoutes } from "./routes/hooks.js";

const PORT = parseInt(process.env.PORT ?? "7331", 10);

async function main() {
  const app = Fastify({ logger: { level: "info" } });

  await app.register(cors, { origin: true });
  await app.register(websocket);

  const registry = new Registry();
  const hub = new WsHub(registry);

  // Wire collectors into registry
  const claude = new ClaudeCollector();
  claude.onEvent((e) => registry.handleEvent(e));

  const hermes = new HermesCollector();
  hermes.onEvent((e) => registry.handleEvent(e));

  // Start collectors
  claude.start();
  await hermes.start();

  // Register routes
  registerAgentRoutes(app, registry);
  registerSessionRoutes(app, registry);
  registerDiagramRoutes(app, registry);
  registerHookRoutes(app, registry);

  // WebSocket endpoint
  app.get("/ws", { websocket: true }, (socket) => {
    hub.addClient(socket);
  });

  // Health check
  app.get("/health", async () => ({ status: "ok", agents: registry.getAgents().length }));

  await app.listen({ port: PORT, host: "0.0.0.0" });
  console.log(`Agent dashboard backend running on http://0.0.0.0:${PORT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
