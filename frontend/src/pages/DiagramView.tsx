import { useCallback, useEffect } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  BackgroundVariant,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AgentNode, SessionNode, SkillNode, McpServerNode, ConfigNode } from "../components/diagram/nodes";

const nodeTypes = {
  agent: AgentNode,
  session: SessionNode,
  skill: SkillNode,
  "mcp-server": McpServerNode,
  config: ConfigNode,
};

interface DiagramData {
  nodes: Array<{ id: string; kind: string; label: string; status?: string; agentType?: string; metadata: Record<string, unknown> }>;
  edges: Array<{ id: string; source: string; target: string; label?: string; edgeType: string }>;
}

async function fetchDiagram(scope: string): Promise<DiagramData> {
  const res = await fetch(`/api/diagram/${encodeURIComponent(scope)}`);
  return res.json() as Promise<DiagramData>;
}

// Simple grid layout since we don't have dagre
function layoutNodes(rawNodes: DiagramData["nodes"]): Node[] {
  const byKind: Record<string, DiagramData["nodes"]> = {};
  for (const n of rawNodes) {
    (byKind[n.kind] ??= []).push(n);
  }

  const kindOrder = ["agent", "session", "subagent", "skill", "mcp-server", "config", "cron-job", "profile"];
  const layouted: Node[] = [];
  let y = 0;

  for (const kind of kindOrder) {
    const group = byKind[kind] ?? [];
    if (!group.length) continue;
    const xSpacing = kind === "agent" ? 240 : kind === "session" ? 180 : 140;
    const xStart = -(group.length - 1) * xSpacing / 2;
    group.forEach((n, i) => {
      layouted.push({
        id: n.id,
        type: n.kind,
        position: { x: xStart + i * xSpacing, y },
        data: { label: n.label, status: n.status, agentType: n.agentType, ...n.metadata },
        draggable: true,
      });
    });
    y += kind === "agent" ? 140 : kind === "session" ? 110 : 90;
  }

  return layouted;
}

function toFlowEdges(rawEdges: DiagramData["edges"]): Edge[] {
  const edgeColors: Record<string, string> = {
    "runs": "#22c55e",
    "uses-skill": "#3b82f6",
    "uses-mcp": "#f97316",
    "configured-by": "#64748b",
    "spawns-subagent": "#a855f7",
    "has-job": "#eab308",
  };
  return rawEdges.map(e => ({
    id: e.id,
    source: e.source,
    target: e.target,
    label: e.label,
    animated: e.edgeType === "runs",
    style: { stroke: edgeColors[e.edgeType] ?? "#4a5270", strokeWidth: 1.5 },
    labelStyle: { fill: "#64748b", fontSize: 10 },
  }));
}

export function DiagramView() {
  const nav = useNavigate();
  const [searchParams] = useSearchParams();
  const agentFilter = searchParams.get("agent");
  const scope = agentFilter ? `agent:${agentFilter}` : "system";

  const { data, isLoading } = useQuery({
    queryKey: ["diagram", scope],
    queryFn: () => fetchDiagram(scope),
    refetchInterval: 10000,
  });

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  useEffect(() => {
    if (!data) return;
    setNodes(layoutNodes(data.nodes));
    setEdges(toFlowEdges(data.edges));
  }, [data, setNodes, setEdges]);

  const onNodeClick = useCallback((_: unknown, node: Node) => {
    const kind = (node.data as Record<string, unknown>).kind ?? node.type;
    if (kind === "agent" || node.type === "agent") {
      nav(`/agents/${encodeURIComponent(node.id)}`);
    } else if (kind === "session" || node.type === "session") {
      const sessionId = node.id.replace("session:", "");
      // Find agent for this session — navigate to session detail via agents
      nav(`/agents/unknown/sessions/${encodeURIComponent(sessionId)}`);
    }
  }, [nav]);

  return (
    <div className="h-screen bg-[#0f1117] flex flex-col">
      <header className="border-b border-[#2d3044] bg-[#1a1d27] px-6 py-3 flex items-center gap-3 flex-shrink-0">
        <button onClick={() => nav("/")} className="text-[#64748b] hover:text-[#94a3b8] text-sm">← Back</button>
        <h1 className="text-[#e2e8f0] font-semibold text-sm">
          {agentFilter ? `Agent Diagram: ${agentFilter}` : "System Diagram"}
        </h1>
        <div className="ml-auto text-xs text-[#475569]">
          {isLoading ? "Loading…" : `${nodes.length} nodes, ${edges.length} edges`}
        </div>
      </header>

      <div className="flex-1">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={onNodeClick}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.1}
          maxZoom={2}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#2d3044" />
          <Controls style={{ background: "#1a1d27", borderColor: "#2d3044" }} />
          <MiniMap
            style={{ background: "#1a1d27", border: "1px solid #2d3044" }}
            nodeColor={(n) => {
              const kind = n.type;
              if (kind === "agent") return "#a855f7";
              if (kind === "session") return "#22c55e";
              if (kind === "skill") return "#3b82f6";
              if (kind === "mcp-server") return "#f97316";
              return "#4a5270";
            }}
          />
        </ReactFlow>
      </div>
    </div>
  );
}
