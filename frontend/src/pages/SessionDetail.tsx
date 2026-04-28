import { useParams, useNavigate } from "react-router-dom";
import { useDashboard } from "../store/dashboard";
import { StatusBadge } from "../components/StatusBadge";
import { Layout } from "../components/Layout";
import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import type { Message, ToolCall } from "../types";

async function fetchMessages(sessionId: string): Promise<Message[]> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/messages?limit=200`);
  const data = await res.json() as { messages: Message[] };
  return data.messages ?? [];
}

function relTime(ts: number) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function fmtDuration(start: number, end: number) {
  const ms = end - start;
  if (ms < 60_000) return `${Math.floor(ms / 1000)}s`;
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m`;
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `${h}h ${m}m`;
}

function getToolCategory(name: string): { cls: string; icon: string } {
  const n = name.toLowerCase();
  if (n.includes("read") || n.includes("view") || n.includes("get") || n === "ls" || n === "glob") return { cls: "tool-read",  icon: "⬡" };
  if (n.includes("write") || n.includes("edit") || n.includes("create") || n === "str_replace_based_edit") return { cls: "tool-write", icon: "✎" };
  if (n === "bash" || n.includes("exec") || n.includes("run")) return { cls: "tool-bash",  icon: ">" };
  if (n.includes("web") || n.includes("fetch") || n.includes("search") || n.includes("browse")) return { cls: "tool-web",   icon: "◉" };
  if (n.includes("agent") || n.includes("task") || n.includes("spawn")) return { cls: "tool-agent", icon: "⬡" };
  return { cls: "tool-other", icon: "◈" };
}

function ToolCallBlock({ tc }: { tc: ToolCall }) {
  const [open, setOpen] = useState(false);
  const { cls, icon } = getToolCategory(tc.name);

  const inputStr = useMemo(() => {
    try { return JSON.stringify(tc.input, null, 2); }
    catch { return String(tc.input); }
  }, [tc.input]);

  return (
    <div
      className={`${cls} rounded-lg overflow-hidden`}
      style={{ border: "1px solid var(--tool-border)", marginBottom: 4 }}
    >
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-left transition-colors"
        style={{ background: "var(--tool-bg)", color: "var(--tool-text)" }}
      >
        <span className="text-[11px] font-mono opacity-70 flex-shrink-0 w-3">{icon}</span>
        <span className="text-[11px] font-semibold" style={{ fontFamily: "var(--font-mono)" }}>{tc.name}</span>
        <span className="ml-auto text-[9px] opacity-40 flex-shrink-0">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div style={{ background: "color-mix(in srgb, var(--tool-bg) 40%, var(--surface))", borderTop: "1px solid var(--tool-border)" }}>
          <pre
            className="px-3 py-2 text-[10px] overflow-auto max-h-48 leading-relaxed"
            style={{ color: "var(--text-2)", fontFamily: "var(--font-mono)" }}
          >
            {inputStr}
          </pre>
        </div>
      )}
    </div>
  );
}

function MessageRow({ msg }: { msg: Message }) {
  const isUser = msg.role === "user";
  const isTool = msg.role === "tool";

  if (isTool) {
    return (
      <div className="pl-8 pr-2 py-0.5">
        <div
          className="rounded-lg px-3 py-2 text-[10px]"
          style={{
            background: "color-mix(in srgb, var(--border) 60%, var(--surface))",
            border: "1px solid var(--border)",
            color: "var(--text-3)",
            fontFamily: "var(--font-mono)",
          }}
        >
          <span className="opacity-60 mr-2">→ result</span>
          <pre className="inline whitespace-pre-wrap break-all">{msg.content?.slice(0, 400)}{(msg.content?.length ?? 0) > 400 ? "…" : ""}</pre>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex gap-3 py-2 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {/* Role indicator */}
      <div className="flex-shrink-0 mt-0.5">
        <div
          className="w-5 h-5 rounded flex items-center justify-center text-[8px] font-bold"
          style={{
            background: isUser
              ? "color-mix(in srgb, var(--accent-claude) 12%, var(--surface))"
              : "color-mix(in srgb, var(--accent-hermes) 10%, var(--surface))",
            color: isUser ? "var(--accent-claude)" : "var(--accent-hermes)",
            border: `1px solid ${isUser ? "color-mix(in srgb, var(--accent-claude) 22%, transparent)" : "color-mix(in srgb, var(--accent-hermes) 18%, transparent)"}`,
            fontFamily: "var(--font-mono)",
          }}
        >
          {isUser ? "U" : "A"}
        </div>
      </div>

      <div className={`flex-1 min-w-0 ${isUser ? "items-end" : "items-start"} flex flex-col`}>
        {/* Header */}
        <div className={`flex items-center gap-2 mb-1 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
          <span
            className="text-[9px] uppercase tracking-widest font-semibold"
            style={{
              color: isUser ? "var(--accent-claude)" : "var(--accent-hermes)",
              fontFamily: "var(--font-mono)",
            }}
          >
            {isUser ? "user" : (msg.model?.split("/").pop() ?? "assistant")}
          </span>
          <span className="text-[9px]" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
            {relTime(new Date(msg.timestamp).getTime())}
          </span>
        </div>

        {/* Content bubble */}
        {msg.content && (
          <div
            className="rounded-xl px-3 py-2 text-sm leading-relaxed max-w-[85%]"
            style={{
              background: isUser
                ? "color-mix(in srgb, var(--accent-claude) 6%, var(--card))"
                : "var(--card)",
              border: `1px solid ${isUser ? "color-mix(in srgb, var(--accent-claude) 14%, var(--border))" : "var(--border)"}`,
              color: "var(--text)",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {msg.content}
          </div>
        )}

        {/* Tool calls */}
        {msg.toolCalls && msg.toolCalls.length > 0 && (
          <div className="mt-1.5 w-full max-w-lg space-y-0.5">
            {msg.toolCalls.map(tc => (
              <ToolCallBlock key={tc.id} tc={tc} />
            ))}
          </div>
        )}

        {/* Token usage */}
        {msg.tokens && (msg.tokens.input > 0 || msg.tokens.output > 0) && (
          <div className="mt-1 flex gap-3 text-[9px]" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
            {msg.tokens.input  > 0 && <span>↑{msg.tokens.input.toLocaleString()}</span>}
            {msg.tokens.output > 0 && <span>↓{msg.tokens.output.toLocaleString()}</span>}
            {(msg.tokens.cacheRead ?? 0) > 0 && <span>cache {msg.tokens.cacheRead!.toLocaleString()}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

export function SessionDetail() {
  const { id: agentId, sid: sessionId } = useParams<{ id: string; sid: string }>();
  const nav = useNavigate();
  const decodedAgentId   = decodeURIComponent(agentId ?? "");
  const decodedSessionId = decodeURIComponent(sessionId ?? "");

  const session      = useDashboard((s) => s.sessions.find(s => s.id === decodedSessionId));
  const liveMessages = useDashboard((s) => s.messages[decodedSessionId]) ?? [];

  const { data: fetchedMessages } = useQuery({
    queryKey: ["messages", decodedSessionId],
    queryFn:  () => fetchMessages(decodedSessionId),
    enabled:  !!decodedSessionId,
    staleTime: 5000,
  });

  const allMessages = useMemo(() => {
    const seen = new Set<string>();
    return [...(fetchedMessages ?? []), ...liveMessages].filter(m => {
      if (seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });
  }, [fetchedMessages, liveMessages]);

  const totalTokens = useMemo(() =>
    allMessages.reduce((acc, m) => ({
      input:  acc.input  + (m.tokens?.input  ?? 0),
      output: acc.output + (m.tokens?.output ?? 0),
    }), { input: 0, output: 0 }),
    [allMessages]
  );

  const title = useMemo(() => {
    if (session?.title) return session.title;
    const firstUser = allMessages.find(m => m.role === "user");
    if (firstUser?.content) {
      const t = firstUser.content.replace(/\n/g, " ").trim();
      return t.length > 60 ? t.slice(0, 60) + "…" : t;
    }
    return "Untitled session";
  }, [session?.title, allMessages]);

  const uniqueTools = useMemo(() => {
    const names = new Set<string>();
    allMessages.forEach(m => {
      m.toolCalls?.forEach(tc => names.add(tc.name));
    });
    return Array.from(names);
  }, [allMessages]);

  const duration = useMemo(() => {
    if (session?.startedAt && session?.updatedAt) {
      return fmtDuration(session.startedAt, session.updatedAt);
    }
    return "—";
  }, [session]);

  const tokenMax = Math.max(totalTokens.input + totalTokens.output, 1);
  const inputPct = (totalTokens.input / tokenMax) * 100;
  const outputPct = (totalTokens.output / tokenMax) * 100;

  return (
    <Layout>
      {/* Header */}
      <div
        className="flex items-center gap-3 px-6 flex-shrink-0"
        style={{ height: "var(--header-h)", borderBottom: "1px solid var(--border)" }}
      >
        <button
          onClick={() => nav(`/agents/${encodeURIComponent(decodedAgentId)}`)}
          className="text-xs transition-colors"
          style={{ color: "var(--text-3)" }}
          onMouseEnter={e => (e.currentTarget.style.color = "var(--text-2)")}
          onMouseLeave={e => (e.currentTarget.style.color = "var(--text-3)")}
        >
          ← Agent
        </button>
        <span style={{ color: "var(--border-bright)" }}>/</span>
        <span className="text-xs" style={{ color: "var(--text-2)", fontFamily: "var(--font-mono)" }}>
          {decodedSessionId.slice(0, 12)}…
        </span>
        {session && <StatusBadge status={session.status} />}
      </div>

      <div className="flex-1 overflow-y-auto dot-grid">
        <div className="px-6 py-4 max-w-4xl mx-auto space-y-4">

          {/* Metadata panel */}
          <div
            className="rounded-xl p-4 space-y-3"
            style={{ background: "var(--card)", border: "1px solid var(--border)" }}
          >
            {/* Title row */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-widest mb-0.5" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
                  Session Title
                </div>
                <div className="text-sm font-medium" style={{ color: "var(--text)" }}>
                  {title}
                </div>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-widest" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>Model</div>
                  <div className="text-xs" style={{ color: "var(--text-2)", fontFamily: "var(--font-mono)" }}>
                    {session?.model ? session.model.split("/").pop() : "—"}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-widest" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>Platform</div>
                  <div className="text-xs" style={{ color: "var(--text-2)", fontFamily: "var(--font-mono)" }}>
                    {session?.platform ?? "—"}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-widest" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>Duration</div>
                  <div className="text-xs" style={{ color: "var(--text-2)", fontFamily: "var(--font-mono)" }}>
                    {duration}
                  </div>
                </div>
              </div>
            </div>

            {/* Token usage bar */}
            {(totalTokens.input > 0 || totalTokens.output > 0) && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] uppercase tracking-widest" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
                    Token Usage
                  </span>
                  <span className="text-[10px]" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
                    ↑{totalTokens.input.toLocaleString()}   ↓{totalTokens.output.toLocaleString()}   total {(totalTokens.input + totalTokens.output).toLocaleString()}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full overflow-hidden flex" style={{ background: "var(--surface)" }}>
                  {totalTokens.input > 0 && (
                    <div
                      className="h-full"
                      style={{ width: `${inputPct}%`, background: "var(--accent-claude)" }}
                      title={`Input: ${totalTokens.input.toLocaleString()}`}
                    />
                  )}
                  {totalTokens.output > 0 && (
                    <div
                      className="h-full"
                      style={{ width: `${outputPct}%`, background: "var(--accent-hermes)" }}
                      title={`Output: ${totalTokens.output.toLocaleString()}`}
                    />
                  )}
                </div>
              </div>
            )}

            {/* Tool usage summary */}
            {uniqueTools.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] uppercase tracking-widest" style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>Tools</span>
                {uniqueTools.map(name => (
                  <span
                    key={name}
                    className="px-1.5 py-0.5 rounded text-[10px]"
                    style={{
                      background: "color-mix(in srgb, var(--accent-hermes) 8%, var(--surface))",
                      color: "var(--accent-hermes)",
                      border: "1px solid color-mix(in srgb, var(--accent-hermes) 16%, transparent)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {name}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Messages */}
          {allMessages.length === 0 ? (
            <div
              className="flex items-center justify-center rounded-xl"
              style={{ height: 200, border: "1px dashed var(--border)", color: "var(--text-3)", fontSize: 13 }}
            >
              No messages yet
            </div>
          ) : (
            <div className="space-y-0.5">
              {allMessages.map(msg => (
                <MessageRow key={msg.id} msg={msg} />
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
