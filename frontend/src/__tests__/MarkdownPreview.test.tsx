import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MarkdownPreview } from "../components/MarkdownPreview";

describe("MarkdownPreview", () => {
  let originalScrollHeight: PropertyDescriptor | undefined;

  beforeEach(() => {
    originalScrollHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollHeight");
  });

  afterEach(() => {
    if (originalScrollHeight) {
      Object.defineProperty(HTMLElement.prototype, "scrollHeight", originalScrollHeight);
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (HTMLElement.prototype as any).scrollHeight;
    }
  });

  it("renders markdown content correctly", () => {
    render(<MarkdownPreview content="# Hello World" />);
    expect(screen.getByRole("heading", { name: /Hello World/i })).toBeInTheDocument();
  });

  it("toggles show more / show less when maxHeight is set and content overflows", async () => {
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
      configurable: true,
      get() {
        return 300;
      },
    });

    render(<MarkdownPreview content={"Line\n".repeat(50)} maxHeight={100} />);

    const showMore = await screen.findByRole("button", { name: /Show more/i });
    expect(showMore).toBeInTheDocument();

    fireEvent.click(showMore);
    expect(await screen.findByRole("button", { name: /Show less/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Show less/i }));
    expect(await screen.findByRole("button", { name: /Show more/i })).toBeInTheDocument();
  });
});
