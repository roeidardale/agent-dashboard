export type AgentType = "claude-code" | "hermes" | string;
export type AgentStatus = "running" | "idle" | "stopped" | "static";
export type SessionStatus = "active" | "completed" | "unknown";
export type MessageRole = "user" | "assistant" | "tool" | "system";

export interface McpServer { name: string; command?: string; type?: string }
export interface SkillRef { name: string; category: string; path: string; content?: string }
export interface MemoryRef { name: string; path: string; content?: string }
export interface CronJob { name: string; schedule: string; enabled: boolean; lastRun?: string }
export interface SkillDetail extends SkillRef { content: string }

export interface AgentInstance {
  id: string;
  type: AgentType;
  name: string;
  status: AgentStatus;
  pid?: number;
  version?: string;
  model?: string;
  startedAt?: number;
  updatedAt?: number;
  cwd?: string;
  activeSessions: string[];
  mcpServers?: McpServer[];
  skills?: SkillRef[];
  config?: Record<string, unknown>;
  soul?: string;
  configYaml?: string;
  personalities?: Record<string, string>;
  memories?: MemoryRef[];
  cronJobs?: CronJob[];
  skillDetails?: SkillDetail[];
}

export interface Session {
  id: string;
  agentId: string;
  title?: string;
  model?: string;
  cwd?: string;
  status: SessionStatus;
  platform?: string;
  startedAt: number;
  updatedAt: number;
  messageCount: number;
  tokenUsage?: { input: number; output: number; cacheRead: number; cacheWrite: number };
}

export interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
  result?: unknown;
  startedAt?: number;
  completedAt?: number;
  durationMs?: number;
}

export interface Message {
  id: string;
  sessionId: string;
  role: MessageRole;
  content: string;
  timestamp: string;
  toolCalls?: ToolCall[];
  parentId?: string;
  model?: string;
  tokens?: { input: number; output: number; cacheRead?: number; cacheWrite?: number };
}

export type DashboardEvent =
  | { type: "snapshot"; agents: AgentInstance[]; sessions: Session[] }
  | { type: "agent:registered"; agent: AgentInstance }
  | { type: "agent:updated"; agent: AgentInstance }
  | { type: "agent:status-changed"; agentId: string; status: AgentStatus }
  | { type: "session:started"; session: Session }
  | { type: "session:updated"; sessionId: string; patch: Partial<Session> }
  | { type: "message:appended"; sessionId: string; message: Message }
  | { type: "tool:started"; sessionId: string; toolCall: ToolCall }
  | { type: "tool:completed"; sessionId: string; toolCallId: string; result: unknown }
  | { type: "diagnostic"; agentId: string; level: string; text: string };
