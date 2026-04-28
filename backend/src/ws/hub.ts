import type { WebSocket } from "@fastify/websocket";
import type { DashboardEvent } from "../models/event.js";
import type { Registry } from "../registry.js";

export class WsHub {
  private clients = new Set<WebSocket>();

  constructor(private registry: Registry) {
    registry.onEvent((event) => this.broadcast(event));
  }

  addClient(ws: WebSocket) {
    this.clients.add(ws);
    // Send full snapshot on connect
    const snap = this.registry.snapshot();
    ws.send(JSON.stringify({ type: "snapshot", ...snap }));

    ws.on("close", () => this.clients.delete(ws));
    ws.on("error", () => this.clients.delete(ws));
  }

  broadcast(event: DashboardEvent) {
    const payload = JSON.stringify(event);
    for (const client of this.clients) {
      try {
        if (client.readyState === 1 /* OPEN */) {
          client.send(payload);
        }
      } catch { /* client gone */ }
    }
  }
}
