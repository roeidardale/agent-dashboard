import type { AgentInstance } from "./models/agent.js";
import type { Session, Message } from "./models/session.js";
import type { DashboardEvent } from "./models/event.js";

export class Registry {
  private agents = new Map<string, AgentInstance>();
  private sessions = new Map<string, Session>();
  private messages = new Map<string, Message[]>(); // sessionId -> messages (last 500)
  private handlers: Array<(event: DashboardEvent) => void> = [];

  onEvent(handler: (event: DashboardEvent) => void) {
    this.handlers.push(handler);
  }

  private broadcast(event: DashboardEvent) {
    for (const h of this.handlers) h(event);
  }

  handleEvent(event: DashboardEvent) {
    switch (event.type) {
      case "agent:registered": {
        const existing = this.agents.get(event.agent.id);
        if (!existing) {
          this.agents.set(event.agent.id, event.agent);
          this.broadcast(event);
        } else {
          // Merge - update status if changed
          const updated = {
            ...existing,
            ...event.agent,
            soul: event.agent.soul ?? existing.soul,
            configYaml: event.agent.configYaml ?? existing.configYaml,
            personalities: event.agent.personalities ?? existing.personalities,
            memories: event.agent.memories ?? existing.memories,
            cronJobs: event.agent.cronJobs ?? existing.cronJobs,
            skillDetails: event.agent.skillDetails ?? existing.skillDetails,
          };
          this.agents.set(event.agent.id, updated);
          this.broadcast({ type: "agent:updated", agent: updated });
        }
        break;
      }
      case "agent:updated": {
        const existing = this.agents.get(event.agent.id);
        const merged = {
          ...(existing ?? {}),
          ...event.agent,
          soul: event.agent.soul ?? existing?.soul,
          configYaml: event.agent.configYaml ?? existing?.configYaml,
          personalities: event.agent.personalities ?? existing?.personalities,
          memories: event.agent.memories ?? existing?.memories,
          cronJobs: event.agent.cronJobs ?? existing?.cronJobs,
          skillDetails: event.agent.skillDetails ?? existing?.skillDetails,
        } as AgentInstance;
        this.agents.set(event.agent.id, merged);
        this.broadcast({ type: "agent:updated", agent: merged });
        break;
      }
      case "agent:status-changed": {
        const agent = this.agents.get(event.agentId);
        if (agent) {
          agent.status = event.status;
          this.broadcast(event);
        }
        break;
      }
      case "session:started": {
        if (!this.sessions.has(event.session.id)) {
          this.sessions.set(event.session.id, event.session);
          this.messages.set(event.session.id, []);
          // Link session to agent
          const agentId = event.session.agentId;
          const agent = this.agents.get(agentId);
          if (agent && !agent.activeSessions.includes(event.session.id)) {
            agent.activeSessions = [...agent.activeSessions, event.session.id];
          }
          this.broadcast(event);
        }
        break;
      }
      case "session:updated": {
        const session = this.sessions.get(event.sessionId);
        if (session) {
          Object.assign(session, event.patch);
          this.broadcast(event);
        }
        break;
      }
      case "message:appended": {
        const session = this.sessions.get(event.sessionId);
        if (session) {
          session.messageCount++;
          session.updatedAt = Date.now();
          if (event.message.model) session.model = event.message.model;
        }
        const msgs = this.messages.get(event.sessionId) ?? [];
        msgs.push(event.message);
        if (msgs.length > 500) msgs.splice(0, msgs.length - 500);
        this.messages.set(event.sessionId, msgs);
        this.broadcast(event);
        break;
      }
      default:
        this.broadcast(event);
    }
  }

  getAgents(): AgentInstance[] {
    return Array.from(this.agents.values());
  }

  getAgent(id: string): AgentInstance | undefined {
    return this.agents.get(id);
  }

  getSessions(agentId?: string): Session[] {
    const all = Array.from(this.sessions.values());
    return agentId ? all.filter(s => s.agentId === agentId) : all;
  }

  getSession(id: string): Session | undefined {
    return this.sessions.get(id);
  }

  getMessages(sessionId: string, after?: string): Message[] {
    const msgs = this.messages.get(sessionId) ?? [];
    if (!after) return msgs;
    const idx = msgs.findIndex(m => m.id === after);
    return idx >= 0 ? msgs.slice(idx + 1) : msgs;
  }

  snapshot(): { agents: AgentInstance[]; sessions: Session[] } {
    return { agents: this.getAgents(), sessions: this.getSessions() };
  }
}
