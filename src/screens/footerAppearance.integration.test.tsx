import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppFooterAppearanceProvider } from "../components/AppFooter/AppFooterAppearance";
import { Homepage } from "./Homepage";
import { Recent } from "./Recent";

const emptyActivity = { tabs: [], historyEntries: [], conversationEntries: [], bookmarkEntries: [] };

beforeEach(() => vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ["", []] }))));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("screen footer appearance", () => {
  it.each([false, true])("updates Home and scrolled Home without losing the mounted query or feed location (live=%s)", live => {
    const onNavigate = live ? vi.fn() : undefined;
    const { container, rerender } = render(<AppFooterAppearanceProvider value="standard">
      <Homepage scrollSnapEnabled={false} onNavigate={onNavigate} />
    </AppFooterAppearanceProvider>);
    const home = screen.getByRole("main", { name: "Bing homepage" });
    const input = screen.getByRole("searchbox", { name: "Search Bing" });
    const content = screen.getByRole("region", { name: "Homepage content" });
    fireEvent.change(input, { target: { value: "weekend ideas" } });
    fireEvent.scroll(content, { target: { scrollTop: 384 } });

    rerender(<AppFooterAppearanceProvider value="glass"><Homepage scrollSnapEnabled={false} onNavigate={onNavigate} /></AppFooterAppearanceProvider>);
    expect(home).toHaveAttribute("data-footer-appearance", "glass");
    const footer = screen.getByRole("contentinfo", { name: "Bing app navigation" });
    expect(footer).toHaveAttribute("data-footer-appearance", "glass");
    for (const layer of [footer, footer.parentElement!]) {
      if (live) expect(layer).toHaveAttribute("data-live-motion", "true");
      else expect(layer).not.toHaveAttribute("data-live-motion");
    }
    expect(screen.getByRole("searchbox", { name: "Search Bing" })).toBe(input);
    expect(input).toHaveValue("weekend ideas");
    expect(screen.getByRole("region", { name: "Homepage content" })).toBe(content);
    expect(content.scrollTop).toBe(384);
    expect(container.querySelectorAll("[data-ios-home-indicator]")).toHaveLength(1);

    fireEvent.scroll(content, { target: { scrollTop: 0 } });
    expect(home).toHaveAttribute("data-footer-appearance", "glass");
    expect(input).toHaveValue("weekend ideas");
    rerender(<AppFooterAppearanceProvider value="standard"><Homepage scrollSnapEnabled={false} onNavigate={onNavigate} /></AppFooterAppearanceProvider>);
    expect(home).toHaveAttribute("data-footer-appearance", "standard");
    expect(screen.getByRole("searchbox", { name: "Search Bing" })).toBe(input);
  });

  it("updates Recent's app navigation without discarding its search draft", () => {
    const onNavigate = vi.fn();
    const onSearchSubmit = vi.fn();
    const recent = <Recent {...emptyActivity} onNavigate={onNavigate} onSearchSubmit={onSearchSubmit} />;
    const { container, rerender } = render(<AppFooterAppearanceProvider value="standard">{recent}</AppFooterAppearanceProvider>);
    const input = screen.getByRole("searchbox", { name: "Search tabs, recents and bookmarks" });
    fireEvent.change(input, { target: { value: "weekend ideas" } });

    rerender(<AppFooterAppearanceProvider value="glass">{recent}</AppFooterAppearanceProvider>);
    expect(screen.getByRole("main", { name: "Recent page" })).toHaveAttribute("data-footer-appearance", "glass");
    const footer = screen.getByRole("contentinfo", { name: "Bing app navigation" });
    expect(footer).toHaveAttribute("data-footer-appearance", "glass");
    expect(footer).toHaveAttribute("data-live-motion", "true");
    expect(within(footer).getByRole("button", { name: "Recent" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("searchbox", { name: "Search tabs, recents and bookmarks" })).toBe(input);
    expect(input).toHaveValue("weekend ideas");
    expect(container.querySelectorAll("[data-ios-home-indicator]")).toHaveLength(1);
    fireEvent.click(within(footer).getByRole("button", { name: "Home" }));
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith("home");
  });

  it("retains all five browser actions when Recent inherits glass preview settings", () => {
    const onNavigate = vi.fn();
    const onBackToResults = vi.fn();
    const { container } = render(<AppFooterAppearanceProvider value="glass">
      <Recent {...emptyActivity} footerVariant="browser" onNavigate={onNavigate} onBackToResults={onBackToResults} />
    </AppFooterAppearanceProvider>);
    expect(screen.getByRole("main", { name: "Recent page" })).toHaveAttribute("data-footer-appearance", "standard");
    expect(screen.queryByRole("navigation", { name: "Bing app navigation" })).not.toBeInTheDocument();
    const navigation = screen.getByRole("navigation", { name: "Recent browser navigation" });
    expect(navigation.children).toHaveLength(5);
    expect(within(navigation).getByRole("img", { name: "Forward" })).toBeInTheDocument();
    expect(within(navigation).getByRole("img", { name: "Copilot" })).toBeInTheDocument();
    expect(within(navigation).getByRole("button", { name: "Recent" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(within(navigation).getByRole("button", { name: "Back to search results" }));
    expect(onBackToResults).toHaveBeenCalledOnce();
    fireEvent.click(within(navigation).getByRole("button", { name: "Home" }));
    fireEvent.click(within(navigation).getByRole("button", { name: "Recent" }));
    expect(onNavigate.mock.calls).toEqual([["home"], ["collections"]]);
    expect(container.querySelectorAll("[data-ios-home-indicator]")).toHaveLength(1);
  });

  it("keeps one stationary indicator while the keyboard covers Recent's glass navigation", () => {
    const { container } = render(<AppFooterAppearanceProvider value="glass">
      <Recent {...emptyActivity} onNavigate={vi.fn()} onSearchSubmit={vi.fn()} onNewTab={vi.fn()} />
    </AppFooterAppearanceProvider>);
    const input = screen.getByRole("searchbox", { name: "Search tabs, recents and bookmarks" });
    const footer = screen.getByRole("contentinfo", { name: "Bing app navigation" });
    const indicator = container.querySelector<HTMLElement>("[data-ios-home-indicator]");
    fireEvent.focus(input);
    const keyboard = screen.getByRole("group", { name: "iOS keyboard" });
    expect(screen.queryByRole("button", { name: "Home" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New tab" })).not.toBeInTheDocument();
    expect(container.querySelectorAll("[data-ios-home-indicator]")).toHaveLength(1);
    expect(keyboard).not.toContainElement(indicator);

    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("group", { name: "iOS keyboard" })).not.toBeInTheDocument();
    expect(screen.getByRole("contentinfo", { name: "Bing app navigation" })).toBe(footer);
    expect(footer).toHaveAttribute("data-footer-appearance", "glass");
    expect(screen.getByRole("button", { name: "Home" })).toBeVisible();
    expect(screen.getByRole("button", { name: "New tab" })).toBeVisible();
    expect(container.querySelector("[data-ios-home-indicator]")).toBe(indicator);
  });
});
