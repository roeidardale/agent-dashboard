import { useState } from "react";
import { useDashboard } from "../store/dashboard";
import { AgentCard } from "../components/AgentCard";
import { Layout } from "../components/Layout";
import type { AgentType } from "../types";

const FILTERS: Array<{ value: AgentType | "all"; label: string }> = [
  { value: "all",         label: "All"         },
  { value: "hermes",      label: "Hermes"      },
  { value: "claude-code", label: "Claude Code" },
];

function StatCard({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div
      className="rounded-xl px-4 py-3 flex flex-col gap-1"
      style={{ background: "var(--card)", border: "1px solid var(--border)" }}
    >
      <span style={{ color: "var(--text-3)", fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.1em", fontFamily: "var(--font-mono)" }}>
        {label}
      </span>
      <span
        className="text-2xl font-semibold tabular-nums"
        style={{ color: accent ?? "var(--text)", fontFamily: "var(--font-mono)", lineHeight: 1 }}
      >
        {value}
      </span>
    </div>
  );
}

export function SystemOverview() {
  const agents   = useDashboard((s) => s.agents);
  const sessions = useDashboard((s) => s.sessions);
  const [filter, setFilter] = useState<AgentType | "all">("all");

  const filtered = filter === "all" ? agents : agents.filter(a => a.type === filter);

  const totalSkills = agents.reduce((sum, a) => sum + (a.skills?.length ?? 0), 0);

  return (
    <Layout>
      {/* Page header */}
      <div
        className="flex items-center justify-between px-6 flex-shrink-0"
        style={{ height: "var(--header-h)", borderBottom: "1px solid var(--border)" }}
      >
        <h1 className="text-sm font-semibold" style={{ color: "var(--text)" }}>
          Agent Catalog
        </h1>
        <span style={{ color: "var(--text-3)", fontSize: "11px", fontFamily: "var(--font-mono)" }}>
          {agents.length} agent{agents.length !== 1 ? "s" : ""} registered
        </span>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto dot-grid">
        <div className="px-6 py-5 space-y-5">

          {/* Stats row */}
          <div className="grid grid-cols-4 gap-3">
            <StatCard label="Agents"        value={agents.length} />
            <StatCard label="Profiles"      value={agents.length} />
            <StatCard label="Total Sessions" value={sessions.length} accent="var(--accent-hermes)" />
            <StatCard label="Total Skills"   value={totalSkills} accent="var(--accent-claude)" />
          </div>

          {/* Filter tabs */}
          <div className="flex gap-1">
            {FILTERS.map(({ value, label }) => {
              const active = filter === value;
              return (
                <button
                  key={value}
                  onClick={() => setFilter(value)}
                  className="px-3 py-1 rounded-md text-xs transition-all font-medium"
                  style={{
                    background:  active ? "var(--card)" : "transparent",
                    color:       active ? "var(--text)" : "var(--text-3)",
                    border:      `1px solid ${active ? "var(--border-bright)" : "transparent"}`,
                    fontFamily:  "var(--font-ui)",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Agent grid */}
          {filtered.length === 0 ? (
            <div
              className="flex flex-col items-center justify-center rounded-xl"
              style={{ height: 200, border: "1px dashed var(--border)", color: "var(--text-3)" }}
            >
              <span style={{ fontSize: 13 }}>
                {agents.length === 0 ? "Scanning for agents…" : "No agents match this filter"}
              </span>
            </div>
          ) : (
            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
              {filtered.map((agent, i) => (
                <AgentCard key={agent.id} agent={agent} index={i} />
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
