import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatusBadge } from "../components/StatusBadge";

describe("StatusBadge", () => {
  it.each([
    ["running", "var(--running)"],
    ["idle", "var(--idle)"],
    ["stopped", "var(--stopped)"],
    ["static", "var(--static)"],
  ] as [string, string][])("renders correct dot color for status %s", (status, color) => {
    render(<StatusBadge status={status} />);
    const dot = screen.getByText(status).previousElementSibling as HTMLElement;
    expect(dot).toHaveStyle({ background: color });
  });

  it.each([
    ["running", true],
    ["active", true],
    ["idle", false],
    ["stopped", false],
    ["static", false],
  ] as [string, boolean][])('status %s has live-dot: %s', (status, hasLiveDot) => {
    render(<StatusBadge status={status} />);
    const dot = screen.getByText(status).previousElementSibling as HTMLElement;
    if (hasLiveDot) {
      expect(dot).toHaveClass('live-dot');
    } else {
      expect(dot).not.toHaveClass('live-dot');
    }
  });
});
