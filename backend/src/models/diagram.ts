export type NodeKind =
  | "agent"
  | "session"
  | "subagent"
  | "skill"
  | "mcp-server"
  | "config"
  | "cron-job"
  | "profile";

export interface DiagramNode {
  id: string;
  kind: NodeKind;
  label: string;
  status?: string;
  agentType?: string;
  metadata: Record<string, unknown>;
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  edgeType: "runs" | "spawns-subagent" | "uses-skill" | "uses-mcp" | "configured-by" | "has-job";
}

export interface DiagramData {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}
