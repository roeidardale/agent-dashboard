export type AgentType = "claude-code" | "hermes" | string;
export type AgentStatus = "running" | "idle" | "stopped" | "static";

export interface McpServer {
  name: string;
  command?: string;
  args?: string[];
  type?: string;
}

export interface SkillRef {
  name: string;
  category: string;
  path: string;
  content?: string;
}

export interface MemoryRef {
  name: string;
  path: string;
  content?: string;
}

export interface CronJob {
  name: string;
  schedule: string;
  enabled: boolean;
  lastRun?: string;
}

export interface SkillDetail extends SkillRef {
  content: string;
}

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
