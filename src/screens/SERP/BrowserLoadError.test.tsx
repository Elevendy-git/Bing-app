import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrowserLoadError } from "./BrowserLoadError";

afterEach(cleanup);

describe("Browser load error", () => {
  it.each([
    ["weak-signal", "Let's try a better signal", "join Wi-Fi", "weak-signal.png"],
    ["offline", "No internet connection", "reconnect to Wi-Fi", "no-connection.png"],
  ] as const)("shows the matching Figma illustration and recovery action for %s", (kind, title, description, asset) => {
    const onRetry = vi.fn();
    const { container } = render(<BrowserLoadError kind={kind} onRetry={onRetry} />);
    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(description);
    const illustration = container.querySelector("img");
    expect(illustration).toHaveAttribute("src", expect.stringContaining(asset));
    expect(illustration).toHaveAttribute("width", "128");
    expect(illustration).toHaveAttribute("height", "128");
    const retry = screen.getByRole("button", { name: "Refresh" });
    expect(retry).toBeEnabled();
    expect(retry).not.toHaveFocus();
    fireEvent.click(retry);
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("keeps a design preview's retry control passive and unfocusable", () => {
    render(<BrowserLoadError />);
    const retry = screen.getByRole("button", { name: "Refresh" });
    expect(retry).toBeDisabled();
    retry.focus();
    expect(retry).not.toHaveFocus();
    fireEvent.click(retry);
    expect(screen.getByRole("heading", { name: "Let's try a better signal" })).toBeInTheDocument();
  });
});
