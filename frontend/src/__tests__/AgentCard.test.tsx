import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AgentCard } from "../components/AgentCard";
import type { AgentInstance } from "../types";

const mockNavigate = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

beforeEach(() => {
  mockNavigate.mockClear();
});

const baseAgent: AgentInstance = {
  id: "agent-1",
  type: "hermes",
  name: "Hermes Agent",
  status: "running",
  activeSessions: ["sess-1", "sess-2"],
  model: "gpt-4",
  skills: [
    { name: "skill1", category: "cat1", path: "/s1" },
    { name: "skill2", category: "cat2", path: "/s2" },
  ],
  soul: "First line of soul\nSecond line of soul",
};

describe("AgentCard", () => {
  it("renders agent name, type glyph, personality excerpt", () => {
    render(<AgentCard agent={baseAgent} index={0} />);
    expect(screen.getByText("Hermes Agent")).toBeInTheDocument();
    expect(screen.getByText("H")).toBeInTheDocument();
    expect(screen.getByText("“First line of soul”")).toBeInTheDocument();
  });

  it("renders model pill, skill count pill, session count pill", () => {
    render(<AgentCard agent={baseAgent} index={0} />);
    expect(screen.getByText("gpt-4")).toBeInTheDocument();
    expect(screen.getByText("2 skills")).toBeInTheDocument();
    expect(screen.getByText("2 sessions")).toBeInTheDocument();
  });

  it("renders status badge", () => {
    render(<AgentCard agent={baseAgent} index={0} />);
    expect(screen.getByText("running")).toBeInTheDocument();
  });

  it("clicking card navigates", () => {
    render(<AgentCard agent={baseAgent} index={0} />);
    fireEvent.click(screen.getByText("Hermes Agent"));
    expect(mockNavigate).toHaveBeenCalledWith("/agents/agent-1");
  });
});
