import { useParams, useNavigate, Link } from "react-router-dom";
import { useMemo, useState } from "react";
import { useDashboard } from "../store/dashboard";
import { StatusBadge } from "../components/StatusBadge";
import { Layout } from "../components/Layout";
import { MarkdownPreview } from "../components/MarkdownPreview";
import { SkillPreviewModal } from "../components/SkillPreviewModal";
import type { SkillDetail } from "../types";

function relTime(ts: number) {
  const diff = Date.now() - ts;
  if (diff < 60_000)  return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const TYPE_ACCENT: Record<string, string> = {
  "claude-code": "var(--accent-claude)",
  "hermes":      "var(--accent-hermes)",
};

function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section
      className="rounded-xl overflow-hidden"
      style={{ background: "var(--card)", border: "1px solid var(--border)" }}
    >
      <div
        className="px-4 py-2.5 flex items-center justify-between gap-2"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        <h2
          className="text-[10px] font-semibold uppercase tracking-[0.12em]"
          style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}
        >
          {title}
        </h2>
        {right}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

function extractFromConfigYaml(configYaml: string | undefined, key: string): string {
  if (!configYaml) return "—";
  const lines = configYaml.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith(`${key}:`) || trimmed.startsWith(`${key} :`)) {
      const val = trimmed.slice(trimmed.indexOf(":") + 1).trim().replace(/^["']|["']$/g, "");
      return val || "—";
    }
  }
  return "—";
}

function resolveSkills(
  skillDetails?: SkillDetail[],
  skills?: Array<{ name: string; category: string; path: string; content?: string }>
): SkillDetail[] {
  if (skillDetails?.length) return skillDetails;
  if (!skills?.length) return [];
  return skills.map(s => ({ ...s, content: s.content ?? "" }));
}

export function AgentDetail() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const agentId     = decodeURIComponent(id ?? "");
  const agent       = useDashboard((s) => s.agents.find(a => a.id === agentId));
  const rawSessions = useDashboard((s) => s.sessions);
  const sessions    = useMemo(
    () => rawSessions.filter(s => s.agentId === agentId).sort((a, b) => b.updatedAt - a.updatedAt),
    [rawSessions, agentId]
  );

  const [showRawYaml, setShowRawYaml] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState<SkillDetail | null>(null);
  const [expandedPersonality, setExpandedPersonality] = useState<string | null>(null);
  const [expandedMemory, setExpandedMemory] = useState<string | null>(null);

  if (!agent) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center" style={{ color: "var(--text-3)" }}>
          <div className="text-center space-y-2">
            <p className="text-sm">Agent not found</p>
            <button
              onClick={() => nav("/")}
              className="text-xs underline"
              style={{ color: "var(--text-2)" }}
            >
              ← back to overview
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  const accent = TYPE_ACCENT[agent.type] ?? "var(--accent-other)";

  const skills = resolveSkills(agent.skillDetails, agent.skills);
  const personalities = agent.personalities ? Object.entries(agent.personalities) : [];
  const memories = agent.memories ?? [];
  const cronJobs = agent.cronJobs ?? [];

  // config values
  const model = agent.model ?? extractFromConfigYaml(agent.configYaml, "model");
  const provider = extractFromConfigYaml(agent.configYaml, "provider");
  const toolsets = extractFromConfigYaml(agent.configYaml, "toolsets");
  const profile = typeof agent.config?.profile === "string" ? agent.config.profile : "—";

  return (
    <Layout>
      {/* Header */}
      <div
        className="flex items-center gap-3 px-6 flex-shrink-0"
        style={{ height: "var(--header-h)", borderBottom: "1px solid var(--border)" }}
      >
        <button
          onClick={() => nav("/")}
          className="text-xs transition-colors"
          style={{ color: "var(--text-3)" }}
          onMouseEnter={e => (e.currentTarget.style.color = "var(--text-2)")}
          onMouseLeave={e => (e.currentTarget.style.color = "var(--text-3)")}
        >
          ← Overview
        </button>
        <span style={{ color: "var(--border-bright)" }}>/</span>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: accent }} />
          <span className="text-sm font-medium" style={{ color: "var(--text)" }}>{agent.name}</span>
        </div>
        <span
          className="text-[10px] px-2 py-0.5 rounded-full"
          style={{ border: "1px solid color-mix(in srgb, var(--accent-hermes) 22%, transparent)", color: "var(--accent-hermes)", fontFamily: "var(--font-mono)" }}
        >
          {agent.type}
        </span>
        <div
          className="w-1.5 h-1.5 rounded-full"
          title={agent.status}
          style={{ background: agent.status === "running" ? "var(--running)" : agent.status === "idle" ? "var(--accent-other)" : "var(--stopped)" }}
        />
        <button
          onClick={() => nav(`/diagram?agent=${encodeURIComponent(agent.id)}`)}
          className="ml-auto text-[11px] px-3 py-1 rounded-lg transition-all"
          style={{ border: "1px solid var(--border)", color: "var(--text-2)" }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = "var(--border-bright)"; e.currentTarget.style.color = "var(--text)"; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--text-2)"; }}
        >
          Diagram ↗
        </button>
      </div>

      <div className="flex-1 overflow-y-auto dot-grid">
        <div className="p-6 max-w-5xl mx-auto space-y-5">

          {/* SOUL.md hero */}
          <section
            className="rounded-xl overflow-hidden"
            style={{ background: "var(--card)", border: "1px solid color-mix(in srgb, var(--accent-hermes) 25%, var(--border))" }}
          >
            <div
              className="px-4 py-2.5 flex items-center gap-2"
              style={{ borderBottom: "1px solid var(--border)" }}
            >
              <h2
                className="text-[10px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}
              >
                SOUL.md
              </h2>
            </div>
            <div className="p-5">
              {agent.soul ? (
                <div className="prose-sm max-w-none">
                  <MarkdownPreview content={agent.soul} />
                </div>
              ) : (
                <p className="text-xs italic" style={{ color: "var(--text-3)" }}>No SOUL.md defined.</p>
              )}
            </div>
          </section>

          {/* Configuration */}
          <Section
            title="Configuration"
            right={agent.configYaml ? (
              <button
                onClick={() => setShowRawYaml(v => !v)}
                className="text-[10px] px-2 py-0.5 rounded transition-all"
                style={{ border: "1px solid var(--border)", color: "var(--text-3)", fontFamily: "var(--font-mono)" }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = "var(--border-bright)"; e.currentTarget.style.color = "var(--text-2)"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--text-3)"; }}
              >
                {showRawYaml ? "Structured" : "Raw YAML"}
              </button>
            ) : undefined}
          >
            {showRawYaml && agent.configYaml ? (
              <pre
                className="text-[11px] overflow-auto max-h-96 leading-relaxed rounded-lg p-3"
                style={{ background: "var(--surface)", color: "var(--text-2)", fontFamily: "var(--font-mono)", border: "1px solid var(--border)" }}
              >
                {agent.configYaml}
              </pre>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {([
                  ["Model", model || "—"],
                  ["Provider", provider],
                  ["Toolsets", toolsets],
                  ["Profile", profile],
                ] as [string, string][]).map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded-lg px-3 py-2"
                    style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
                  >
                    <div className="text-[10px] uppercase tracking-widest mb-0.5" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>{k}</div>
                    <div className="text-xs truncate" style={{ color: "var(--text-2)", fontFamily: "var(--font-mono)" }}>{v}</div>
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* Skills */}
          {skills.length > 0 && (
            <Section title={`Skills — ${skills.length}`}>
              <div className="flex flex-wrap gap-1.5">
                {skills.map(s => (
                  <button
                    key={`${s.category}/${s.name}`}
                    onClick={() => setSelectedSkill(s)}
                    className="px-2 py-0.5 rounded text-[10px] transition-all hover:brightness-110"
                    style={{
                      background: "color-mix(in srgb, var(--accent-hermes) 10%, var(--surface))",
                      color: "var(--accent-hermes)",
                      border: "1px solid color-mix(in srgb, var(--accent-hermes) 20%, transparent)",
                      fontFamily: "var(--font-mono)",
                      cursor: "pointer",
                    }}
                  >
                    {s.category}/{s.name}
                  </button>
                ))}
              </div>
            </Section>
          )}

          {/* Personalities */}
          {personalities.length > 0 && (
            <Section title={`Personalities — ${personalities.length}`}>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {personalities.map(([name]) => (
                  <button
                    key={name}
                    onClick={() => setExpandedPersonality(expandedPersonality === name ? null : name)}
                    className="px-2 py-0.5 rounded text-[10px] transition-all hover:brightness-110"
                    style={{
                      background: "color-mix(in srgb, var(--accent-claude) 10%, var(--surface))",
                      color: "var(--accent-claude)",
                      border: "1px solid color-mix(in srgb, var(--accent-claude) 20%, transparent)",
                      fontFamily: "var(--font-mono)",
                      cursor: "pointer",
                    }}
                  >
                    {name} {expandedPersonality === name ? "▴" : "▾"}
                  </button>
                ))}
              </div>
              {expandedPersonality && (
                <div
                  className="rounded-lg p-3 text-xs leading-relaxed"
                  style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text-2)" }}
                >
                  <div className="text-[10px] uppercase tracking-widest mb-1" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
                    {expandedPersonality}
                  </div>
                  {personalities.find(([n]) => n === expandedPersonality)?.[1] || ""}
                </div>
              )}
            </Section>
          )}

          {/* MCP Servers */}
          {(agent.mcpServers?.length ?? 0) > 0 && (
            <Section title={`MCP Servers — ${agent.mcpServers!.length}`}>
              <div className="space-y-1.5">
                {agent.mcpServers!.map(m => (
                  <div
                    key={m.name}
                    className="flex items-center gap-2.5 text-xs rounded-lg px-3 py-2"
                    style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "var(--running)" }} />
                    <span style={{ color: "var(--text)" }}>{m.name}</span>
                    {m.command && (
                      <span className="truncate text-[10px]" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
                        {m.command}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Memories */}
          {memories.length > 0 && (
            <Section title={`Memories — ${memories.length}`}>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {memories.map(m => (
                  <button
                    key={m.name}
                    onClick={() => setExpandedMemory(expandedMemory === m.name ? null : m.name)}
                    className="px-2 py-0.5 rounded text-[10px] transition-all hover:brightness-110"
                    style={{
                      background: "color-mix(in srgb, var(--accent-other) 10%, var(--surface))",
                      color: "var(--accent-other)",
                      border: "1px solid color-mix(in srgb, var(--accent-other) 18%, transparent)",
                      fontFamily: "var(--font-mono)",
                      cursor: "pointer",
                    }}
                  >
                    {m.name} {expandedMemory === m.name ? "▴" : "▾"}
                  </button>
                ))}
              </div>
              {expandedMemory && (
                (() => {
                  const mem = memories.find(m => m.name === expandedMemory);
                  return mem ? (
                    <div
                      className="rounded-lg p-3 text-xs leading-relaxed"
                      style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text-2)" }}
                    >
                      <div className="mb-1 text-[10px] uppercase tracking-widest" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
                        {mem.path}
                      </div>
                      {mem.content ? (
                        <MarkdownPreview content={mem.content} />
                      ) : (
                        <span className="italic" style={{ color: "var(--text-3)" }}>No content loaded.</span>
                      )}
                    </div>
                  ) : null;
                })()
              )}
            </Section>
          )}

          {/* Cron Jobs */}
          {cronJobs.length > 0 && (
            <Section title={`Cron Jobs — ${cronJobs.length}`}>
              <div className="flex flex-wrap gap-2">
                {cronJobs.map(c => (
                  <div
                    key={c.name}
                    className="flex items-center gap-2 px-2.5 py-1 rounded text-[10px]"
                    style={{
                      background: c.enabled
                        ? "color-mix(in srgb, var(--running) 10%, var(--surface))"
                        : "var(--surface)",
                      color: c.enabled ? "var(--running)" : "var(--text-3)",
                      border: "1px solid var(--border)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    <span className="w-1 h-1 rounded-full" style={{ background: c.enabled ? "var(--running)" : "var(--text-3)" }} />
                    <span>{c.name}</span>
                    <span style={{ opacity: 0.7 }}>{c.schedule}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Session History — ALL sessions */}
          <Section title={`Session History — ${sessions.length}`}>
            {sessions.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-3)" }}>No sessions found</p>
            ) : (
              <div className="space-y-0.5">
                {sessions.map(s => (
                  <Link
                    key={s.id}
                    to={`/agents/${encodeURIComponent(agentId)}/sessions/${encodeURIComponent(s.id)}`}
                    className="flex items-center justify-between rounded-lg px-3 py-2 transition-all group"
                    style={{ textDecoration: "none" }}
                    onMouseEnter={e => (e.currentTarget.style.background = "var(--card-hover)")}
                    onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <StatusBadge status={s.status} />
                      <span className="text-xs" style={{ color: "var(--text-2)", fontFamily: "var(--font-mono)" }}>
                        {s.id.slice(0, 8)}
                      </span>
                      {s.model && (
                        <span className="text-[10px] truncate" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
                          {s.model.split("/").pop()}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 flex-shrink-0">
                      <span className="text-[10px]" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
                        {s.messageCount} msg
                      </span>
                      <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
                        {relTime(s.updatedAt)}
                      </span>
                      <span className="text-xs opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--text-2)" }}>→</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Section>
        </div>
      </div>

      {selectedSkill && (
        <SkillPreviewModal skill={selectedSkill} onClose={() => setSelectedSkill(null)} />
      )}
    </Layout>
  );
}
