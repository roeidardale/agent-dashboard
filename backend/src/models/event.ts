import type { AgentInstance, AgentStatus } from "./agent.js";
import type { Session, Message, ToolCall } from "./session.js";

export type DashboardEvent =
  | { type: "agent:registered"; agent: AgentInstance }
  | { type: "agent:updated"; agent: AgentInstance }
  | { type: "agent:status-changed"; agentId: string; status: AgentStatus }
  | { type: "session:started"; session: Session }
  | { type: "session:updated"; sessionId: string; patch: Partial<Session> }
  | { type: "message:appended"; sessionId: string; message: Message }
  | { type: "tool:started"; sessionId: string; toolCall: ToolCall }
  | { type: "tool:completed"; sessionId: string; toolCallId: string; result: unknown; durationMs?: number }
  | { type: "diagnostic"; agentId: string; level: "info" | "warn" | "error"; text: string }
  | { type: "snapshot"; agents: AgentInstance[]; sessions: Session[] };
