import { NavLink } from "react-router-dom";
import { useDashboard } from "../store/dashboard";

const NAV = [
  {
    to: "/",
    label: "Overview",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="1" y="1" width="6" height="6" rx="1.5" fill="currentColor" opacity="0.9"/>
        <rect x="9" y="1" width="6" height="6" rx="1.5" fill="currentColor" opacity="0.5"/>
        <rect x="1" y="9" width="6" height="6" rx="1.5" fill="currentColor" opacity="0.5"/>
        <rect x="9" y="9" width="6" height="6" rx="1.5" fill="currentColor" opacity="0.3"/>
      </svg>
    ),
  },
  {
    to: "/diagram",
    label: "Diagram",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="3" r="2" fill="currentColor" opacity="0.9"/>
        <circle cx="3" cy="13" r="2" fill="currentColor" opacity="0.7"/>
        <circle cx="13" cy="13" r="2" fill="currentColor" opacity="0.7"/>
        <line x1="8" y1="5" x2="3" y2="11" stroke="currentColor" strokeWidth="1.2" opacity="0.5"/>
        <line x1="8" y1="5" x2="13" y2="11" stroke="currentColor" strokeWidth="1.2" opacity="0.5"/>
      </svg>
    ),
  },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const connected = useDashboard((s) => s.connected);
  const agents = useDashboard((s) => s.agents);
  const running = agents.filter(a => a.status === "running").length;

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "var(--bg)" }}>
      {/* Sidebar */}
      <aside
        className="flex flex-col flex-shrink-0 border-r"
        style={{
          width: "var(--sidebar-w)",
          background: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-4 border-b" style={{ borderColor: "var(--border)" }}>
          <div
            className="flex items-center justify-center rounded-lg text-xs font-bold"
            style={{
              width: 28, height: 28,
              background: "linear-gradient(135deg, #e879f9 0%, #22d3ee 100%)",
              color: "#04060c",
              fontFamily: "var(--font-mono)",
              letterSpacing: "-0.5px",
            }}
          >
            AG
          </div>
          <div>
            <p className="text-xs font-semibold leading-tight" style={{ color: "var(--text)" }}>Agent</p>
            <p className="text-[10px] leading-tight" style={{ color: "var(--text-3)" }}>Dashboard</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex flex-col gap-0.5 px-3 py-3 flex-1">
          {NAV.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? "text-white"
                    : "hover:text-white"
                }`
              }
              style={({ isActive }) => ({
                background: isActive ? "var(--card)" : "transparent",
                color: isActive ? "var(--text)" : "var(--text-2)",
                boxShadow: isActive ? `inset 0 0 0 1px var(--border-bright)` : "none",
              })}
            >
              {icon}
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Bottom status */}
        <div className="px-4 py-3 border-t space-y-2" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span
                className={connected ? "live-dot" : ""}
                style={{
                  display: "inline-block",
                  width: 6, height: 6,
                  borderRadius: "50%",
                  background: connected ? "var(--running)" : "var(--stopped)",
                }}
              />
              <span className="text-[10px]" style={{ color: connected ? "var(--running)" : "var(--text-3)" }}>
                {connected ? "Live" : "Offline"}
              </span>
            </div>
            <span className="text-[10px] font-mono" style={{ color: "var(--text-3)" }}>
              {running} running
            </span>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {children}
      </main>
    </div>
  );
}
