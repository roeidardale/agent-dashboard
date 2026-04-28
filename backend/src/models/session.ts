export type SessionStatus = "active" | "completed" | "unknown";
export type MessageRole = "user" | "assistant" | "tool" | "system";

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
