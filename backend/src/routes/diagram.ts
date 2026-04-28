import type { FastifyInstance } from "fastify";
import type { Registry } from "../registry.js";
import type { DiagramData, DiagramNode, DiagramEdge } from "../models/diagram.js";

export function registerDiagramRoutes(app: FastifyInstance, registry: Registry) {
  app.get<{ Params: { scope: string } }>("/api/diagram/:scope", async (req) => {
    const { scope } = req.params;
    const nodes: DiagramNode[] = [];
    const edges: DiagramEdge[] = [];

    const agents = scope === "system"
      ? registry.getAgents()
      : registry.getAgents().filter(a => a.id === scope.replace("agent:", ""));

    for (const agent of agents) {
      nodes.push({
        id: agent.id,
        kind: "agent",
        label: agent.name,
        status: agent.status,
        agentType: agent.type,
        metadata: { pid: agent.pid, version: agent.version, cwd: agent.cwd },
      });

      // Config node
      if (agent.config?.configPath) {
        const configId = `config:${agent.id}`;
        nodes.push({ id: configId, kind: "config", label: String(agent.config.configPath), metadata: {} });
        edges.push({ id: `${agent.id}->${configId}`, source: agent.id, target: configId, edgeType: "configured-by" });
      }

      // MCP servers
      for (const mcp of agent.mcpServers ?? []) {
        const mcpId = `mcp:${agent.id}:${mcp.name}`;
        nodes.push({ id: mcpId, kind: "mcp-server", label: mcp.name, metadata: { command: mcp.command } });
        edges.push({ id: `${agent.id}->${mcpId}`, source: agent.id, target: mcpId, edgeType: "uses-mcp" });
      }

      // Skills (show up to 10 per agent to avoid graph overload)
      for (const skill of (agent.skills ?? []).slice(0, 10)) {
        const skillId = `skill:${agent.id}:${skill.name}`;
        nodes.push({ id: skillId, kind: "skill", label: skill.name, metadata: { category: skill.category } });
        edges.push({ id: `${agent.id}->${skillId}`, source: agent.id, target: skillId, edgeType: "uses-skill" });
      }

      // Sessions
      const sessions = registry.getSessions(agent.id);
      for (const session of sessions.slice(0, 20)) {
        const sessId = `session:${session.id}`;
        nodes.push({
          id: sessId,
          kind: "session",
          label: session.title || session.id.slice(0, 8),
          status: session.status,
          metadata: { messageCount: session.messageCount, model: session.model },
        });
        edges.push({ id: `${agent.id}->${sessId}`, source: agent.id, target: sessId, edgeType: "runs" });
      }
    }

    return { nodes, edges } as DiagramData;
  });
}
