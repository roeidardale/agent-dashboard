import type { AgentStatus, SessionStatus } from "../types";

const cfg: Record<string, { dot: string; text: string }> = {
  running:   { dot: "var(--running)", text: "var(--running)" },
  idle:      { dot: "var(--idle)",    text: "var(--idle)" },
  stopped:   { dot: "var(--stopped)", text: "var(--text-3)" },
  static:    { dot: "var(--static)",  text: "var(--static)" },
  active:    { dot: "var(--running)", text: "var(--running)" },
  completed: { dot: "var(--stopped)", text: "var(--text-3)" },
  unknown:   { dot: "var(--stopped)", text: "var(--text-3)" },
};

export function StatusBadge({ status }: { status: AgentStatus | SessionStatus | string }) {
  const c = cfg[status] ?? cfg.unknown;
  const isLive = status === "running" || status === "active";
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px]"
      style={{ color: c.text, fontFamily: "var(--font-mono)" }}
    >
      <span
        className={isLive ? "live-dot" : ""}
        style={{
          display: "inline-block",
          width: 4, height: 4,
          borderRadius: "50%",
          background: c.dot,
          flexShrink: 0,
        }}
      />
      <span className="lowercase">{status}</span>
    </span>
  );
}
