import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FeedCustomizeCard } from "./FeedCustomizeCard";

afterEach(cleanup);

describe("Feed customization invitation", () => {
  it("reports Get started without dismissing the invitation or starting another flow", () => {
    const onGetStarted = vi.fn(), onDismiss = vi.fn();
    render(<FeedCustomizeCard onGetStarted={onGetStarted} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    expect(onGetStarted).toHaveBeenCalledOnce();
    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.getByRole("article", { name: "Customize your feed" })).toBeVisible();
  });

  it("dismisses internally and reports the dismissal", () => {
    const onDismiss = vi.fn(), onGetStarted = vi.fn();
    render(<FeedCustomizeCard onDismiss={onDismiss} onGetStarted={onGetStarted} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss feed customization" }));
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onGetStarted).not.toHaveBeenCalled();
    expect(screen.queryByRole("article", { name: "Customize your feed" })).not.toBeInTheDocument();
  });

  it("can dismiss without a host callback", () => {
    render(<FeedCustomizeCard />);
    expect(screen.getByRole("heading", { name: "Customize your news feed" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Get started" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss feed customization" }));
    expect(screen.queryByRole("article", { name: "Customize your feed" })).not.toBeInTheDocument();
  });
});
