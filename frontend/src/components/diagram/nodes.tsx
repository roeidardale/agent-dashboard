import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { AgentStatus, SessionStatus } from "../../types";
import { AgentIcon } from "../AgentIcon";
import { StatusBadge } from "../StatusBadge";

export function AgentNode({ data }: NodeProps) {
  const d = data as Record<string, unknown>;
  const statusColors: Record<string, string> = {
    running: "border-green-500/50",
    idle: "border-yellow-500/50",
    stopped: "border-slate-600",
    static: "border-blue-500/50",
  };
  const border = statusColors[d.status as string] ?? "border-slate-600";

  return (
    <div className={`bg-[#1a1d27] border-2 ${border} rounded-xl p-3 min-w-[180px] shadow-lg`}>
      <Handle type="source" position={Position.Bottom} style={{ background: "#4a5270" }} />
      <div className="flex items-center gap-2 mb-2">
        <AgentIcon type={d.agentType as string} size={18} />
        <span className="text-[#e2e8f0] font-semibold text-sm truncate">{d.label as string}</span>
      </div>
      <StatusBadge status={d.status as AgentStatus | SessionStatus} />
      {d.pid != null && <p className="text-[#475569] text-xs mt-1 font-mono">PID {String(d.pid)}</p>}
    </div>
  );
}

export function SessionNode({ data }: NodeProps) {
  const d = data as Record<string, unknown>;
  const isActive = d.status === "active";
  return (
    <div className={`bg-[#12151e] border ${isActive ? "border-green-500/30" : "border-[#2d3044]"} rounded-lg p-2 min-w-[140px] shadow`}>
      <Handle type="target" position={Position.Top} style={{ background: "#4a5270" }} />
      <Handle type="source" position={Position.Bottom} style={{ background: "#4a5270" }} />
      <p className="text-[#94a3b8] font-mono text-xs truncate mb-1">{(d.label as string).slice(0, 8)}…</p>
      <div className="flex items-center justify-between">
        <span className={`text-xs ${isActive ? "text-green-400" : "text-[#475569]"}`}>
          {d.status as string}
        </span>
        <span className="text-[#475569] text-xs">{d.messageCount as number} msgs</span>
      </div>
    </div>
  );
}

export function SkillNode({ data }: NodeProps) {
  const d = data as Record<string, unknown>;
  return (
    <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-2 text-center min-w-[100px]">
      <Handle type="target" position={Position.Top} style={{ background: "#3b82f6" }} />
      <p className="text-blue-400 text-xs font-semibold truncate">{d.label as string}</p>
      <p className="text-[#475569] text-[10px]">{d.category as string}</p>
    </div>
  );
}

export function McpServerNode({ data }: NodeProps) {
  const d = data as Record<string, unknown>;
  return (
    <div className="bg-orange-500/5 border border-orange-500/20 rounded-lg p-2 min-w-[120px]">
      <Handle type="target" position={Position.Top} style={{ background: "#f97316" }} />
      <p className="text-orange-400 text-xs font-semibold mb-0.5">MCP</p>
      <p className="text-[#94a3b8] text-xs truncate">{d.label as string}</p>
    </div>
  );
}

export function ConfigNode({ data }: NodeProps) {
  const d = data as Record<string, unknown>;
  return (
    <div className="bg-[#1a1d27] border border-[#2d3044] rounded px-2 py-1 max-w-[160px]">
      <Handle type="target" position={Position.Top} style={{ background: "#64748b" }} />
      <p className="text-[#475569] text-[10px]">⚙ Config</p>
      <p className="text-[#64748b] font-mono text-[9px] truncate">{(d.label as string).split("/").slice(-2).join("/")}</p>
    </div>
  );
}
