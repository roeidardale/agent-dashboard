import { create } from "zustand";
import type { AgentInstance, Session, Message, DashboardEvent } from "../types";

interface DashboardState {
  agents: AgentInstance[];
  sessions: Session[];
  messages: Record<string, Message[]>; // sessionId -> messages (last 500)
  connected: boolean;
  recentEvents: Array<{ ts: number; event: DashboardEvent }>;

  applyEvent: (event: DashboardEvent) => void;
  setConnected: (v: boolean) => void;

  // Helpers
  getAgent: (id: string) => AgentInstance | undefined;
  getSession: (id: string) => Session | undefined;
  getMessages: (sessionId: string) => Message[];
  getSessionsForAgent: (agentId: string) => Session[];
}

function upsertById<T extends { id: string }>(arr: T[], item: T): T[] {
  const idx = arr.findIndex(x => x.id === item.id);
  if (idx === -1) return [...arr, item];
  const next = [...arr];
  next[idx] = item;
  return next;
}

export const useDashboard = create<DashboardState>((set, get) => ({
  agents: [],
  sessions: [],
  messages: {},
  connected: false,
  recentEvents: [],

  setConnected: (connected) => set({ connected }),

  getAgent: (id) => get().agents.find(a => a.id === id),
  getSession: (id) => get().sessions.find(s => s.id === id),
  getMessages: (sessionId) => get().messages[sessionId] ?? [],
  getSessionsForAgent: (agentId) => get().sessions.filter(s => s.agentId === agentId),

  applyEvent: (event) =>
    set((state) => {
      const recent = [{ ts: Date.now(), event }, ...state.recentEvents].slice(0, 50);

      switch (event.type) {
        case "snapshot": {
          // Merge: keep existing entries not in snapshot, add/update snapshot entries
          const agentMap = new Map(state.agents.map(a => [a.id, a]));
          for (const a of event.agents) agentMap.set(a.id, a);
          const sessionMap = new Map(state.sessions.map(s => [s.id, s]));
          for (const s of event.sessions) sessionMap.set(s.id, s);
          return {
            agents: Array.from(agentMap.values()),
            sessions: Array.from(sessionMap.values()),
            recentEvents: recent,
          };
        }
        case "agent:registered":
        case "agent:updated":
          return { agents: upsertById(state.agents, event.agent), recentEvents: recent };

        case "agent:status-changed": {
          const agents = state.agents.map(a =>
            a.id === event.agentId ? { ...a, status: event.status } : a
          );
          return { agents, recentEvents: recent };
        }
        case "session:started":
          return {
            sessions: upsertById(state.sessions, event.session),
            messages: { ...state.messages, [event.session.id]: [] },
            recentEvents: recent,
          };

        case "session:updated": {
          const sessions = state.sessions.map(s =>
            s.id === event.sessionId ? { ...s, ...event.patch } : s
          );
          return { sessions, recentEvents: recent };
        }
        case "message:appended": {
          const sessions = state.sessions.map(s =>
            s.id === event.sessionId
              ? { ...s, messageCount: s.messageCount + 1, updatedAt: Date.now(), model: event.message.model ?? s.model }
              : s
          );
          const prev = state.messages[event.sessionId] ?? [];
          const msgs = [...prev, event.message].slice(-500);
          return {
            sessions,
            messages: { ...state.messages, [event.sessionId]: msgs },
            recentEvents: recent,
          };
        }
        default:
          return { recentEvents: recent };
      }
    }),
}));
