import { useNavigate } from "react-router-dom";
import type { AgentInstance } from "../types";
import { StatusBadge } from "./StatusBadge";

const TYPE_CFG: Record<string, { accent: string; label: string; glyph: string }> = {
  "claude-code": { accent: "var(--accent-claude)", label: "Claude Code", glyph: "CC" },
  "hermes":      { accent: "var(--accent-hermes)", label: "Hermes",      glyph: "H"  },
};

function getTypeCfg(type: string) {
  return TYPE_CFG[type] ?? { accent: "var(--accent-other)", label: type, glyph: "?" };
}

function firstLine(text: string, max = 60): string {
  const line = text.split(/\r?\n/)[0].trim();
  if (line.length <= max) return line;
  return line.slice(0, max).trimEnd() + "…";
}

export function AgentCard({ agent, index = 0 }: { agent: AgentInstance; index?: number }) {
  const nav = useNavigate();
  const { accent, label, glyph } = getTypeCfg(agent.type);
  const cardClass = agent.type === "claude-code" ? "card-claude" : agent.type === "hermes" ? "card-hermes" : "card-other";

  const skillCount = agent.skills?.length ?? 0;
  const sessionCount = agent.activeSessions.length;

  return (
    <div
      className={`${cardClass} fade-up relative rounded-xl cursor-pointer transition-all duration-200 overflow-hidden`}
      style={{
        background: "var(--card)",
        border: `1px solid var(--border)`,
        animationDelay: `${index * 50}ms`,
      }}
      onClick={() => nav(`/agents/${encodeURIComponent(agent.id)}`)}
    >
      {/* Left accent bar */}
      <div
        className="absolute left-0 top-0 bottom-0 w-[3px]"
        style={{ background: agent.status === "stopped" || agent.status === "static" ? "var(--border-bright)" : accent }}
      />

      <div className="pl-5 pr-4 pt-4 pb-3">
        {/* Top row: glyph + name */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Type glyph */}
            <div
              className="flex items-center justify-center rounded-md text-[10px] font-bold flex-shrink-0"
              style={{
                width: 28, height: 28,
                background: `color-mix(in srgb, ${accent} 12%, var(--surface))`,
                color: accent,
                fontFamily: "var(--font-mono)",
                border: `1px solid color-mix(in srgb, ${accent} 25%, transparent)`,
              }}
            >
              {glyph}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight truncate" style={{ color: "var(--text)" }}>
                {agent.name}
              </p>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
                {label}
              </p>
            </div>
          </div>
        </div>

        {/* Personality excerpt */}
        {agent.soul && (
          <p
            className="text-xs italic mb-3 leading-relaxed"
            style={{ color: "var(--text-2)" }}
          >
            “{firstLine(agent.soul)}”
          </p>
        )}

        {/* Inline metadata pills */}
        <div className="flex flex-wrap items-center gap-2">
          {agent.model && (
            <Pill label={agent.model} />
          )}
          {skillCount > 0 && (
            <Pill label={`${skillCount} skill${skillCount !== 1 ? "s" : ""}`} />
          )}
          {sessionCount > 0 && (
            <Pill label={`${sessionCount} session${sessionCount !== 1 ? "s" : ""}`} />
          )}
        </div>
      </div>

      {/* Bottom-right status dot */}
      <div className="absolute bottom-3 right-4">
        <StatusBadge status={agent.status} />
      </div>
    </div>
  );
}

function Pill({ label }: { label: string }) {
  return (
    <span
      className="inline-block text-[10px] font-medium px-2 py-0.5 rounded-full"
      style={{
        background: "color-mix(in srgb, var(--surface) 80%, var(--border))",
        color: "var(--text-2)",
        border: "1px solid var(--border)",
        fontFamily: "var(--font-mono)",
      }}
    >
      {label}
    </span>
  );
}
