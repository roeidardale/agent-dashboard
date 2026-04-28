import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SkillPreviewModal } from "../components/SkillPreviewModal";
import type { SkillDetail } from "../types";

const mockSkill: SkillDetail = {
  name: "Test Skill",
  category: "test-category",
  path: "/skills/test.md",
  content: "# Test Content\n\nThis is a test.",
};

describe("SkillPreviewModal", () => {
  it("renders null when skill is null", () => {
    const { container } = render(<SkillPreviewModal skill={null} onClose={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders skill name, category, and markdown content when skill is provided", () => {
    render(<SkillPreviewModal skill={mockSkill} onClose={vi.fn()} />);
    expect(screen.getByText("Test Skill")).toBeInTheDocument();
    expect(screen.getByText("test-category")).toBeInTheDocument();
    expect(screen.getByText("Test Content")).toBeInTheDocument();
    expect(screen.getByText("/skills/test.md")).toBeInTheDocument();
  });

  it("closes on Escape key", () => {
    const onClose = vi.fn();
    render(<SkillPreviewModal skill={mockSkill} onClose={onClose} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on overlay click", () => {
    const onClose = vi.fn();
    const { container } = render(<SkillPreviewModal skill={mockSkill} onClose={onClose} />);
    const overlay = container.firstChild as HTMLElement;
    fireEvent.click(overlay);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
