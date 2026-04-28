import type { AgentType } from "../types";

export function AgentIcon({ type, size = 20 }: { type: AgentType; size?: number }) {
  if (type === "claude-code") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="12" r="10" fill="#C084FC" opacity="0.2" />
        <text x="12" y="16" textAnchor="middle" fontSize="11" fill="#C084FC" fontWeight="bold">CC</text>
      </svg>
    );
  }
  if (type === "hermes") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" fill="#3B82F6" opacity="0.2" />
        <text x="12" y="16" textAnchor="middle" fontSize="11" fill="#3B82F6" fontWeight="bold">H</text>
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" fill="#6B7280" opacity="0.2" />
      <text x="12" y="16" textAnchor="middle" fontSize="11" fill="#9CA3AF" fontWeight="bold">?</text>
    </svg>
  );
}
