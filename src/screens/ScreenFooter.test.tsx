import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppFooterAppearanceProvider } from "../components/AppFooter/AppFooterAppearance";
import indicatorStyles from "../components/IOSHomeIndicator/IOSHomeIndicator.module.css";
import { ScreenFooter } from "./ScreenFooter";

afterEach(cleanup);

describe("ScreenFooter", () => {
  it("changes appearance without replacing selection or duplicating the home indicator", () => {
    const { container, rerender } = render(<AppFooterAppearanceProvider value="standard">
      <ScreenFooter />
    </AppFooterAppearanceProvider>);
    const footer = screen.getByRole("contentinfo", { name: "Bing app navigation" });
    const indicator = container.querySelector("[data-ios-home-indicator]")!;
    fireEvent.click(screen.getByRole("button", { name: "Collections" }));
    expect(footer).toHaveAttribute("data-footer-appearance", "standard");
    expect(indicator).toHaveClass(indicatorStyles.overlay);
    expect(footer).not.toHaveAttribute("data-live-motion");

    rerender(<AppFooterAppearanceProvider value="glass"><ScreenFooter /></AppFooterAppearanceProvider>);
    expect(screen.getByRole("contentinfo", { name: "Bing app navigation" })).toBe(footer);
    expect(footer).toHaveAttribute("data-footer-appearance", "glass");
    expect(screen.getByRole("button", { name: "Collections" })).toHaveAttribute("aria-current", "page");
    expect(container.querySelectorAll("[data-ios-home-indicator]")).toHaveLength(1);
    expect(container.querySelector("[data-ios-home-indicator]")).toBe(indicator);
    expect(indicator).toHaveClass(indicatorStyles.overlay);
    expect(footer.parentElement!.children).toHaveLength(2);
  });

  it("lets its host own the safe area in either appearance and honors an explicit standard override", () => {
    const { container, rerender } = render(<AppFooterAppearanceProvider value="glass">
      <ScreenFooter showHomeIndicator={false} />
    </AppFooterAppearanceProvider>);
    const footer = screen.getByRole("contentinfo", { name: "Bing app navigation" });
    expect(footer).toHaveAttribute("data-footer-appearance", "glass");
    expect(container.querySelector("[data-ios-home-indicator]")).toBeNull();
    expect(footer.parentElement!.children).toHaveLength(1);

    rerender(<AppFooterAppearanceProvider value="glass">
      <ScreenFooter variant="standard" showHomeIndicator={false} />
    </AppFooterAppearanceProvider>);
    expect(footer).toHaveAttribute("data-footer-appearance", "standard");
    expect(container.querySelector("[data-ios-home-indicator]")).toBeNull();
    expect(footer.parentElement!.children).toHaveLength(1);
    expect(footer.nextElementSibling).toBeNull();
  });

  it.each([false, true])("propagates animated=%s to the wrapper and retained footer", animated => {
    const { rerender } = render(<AppFooterAppearanceProvider value="standard">
      <ScreenFooter animated={animated} onSelectedTabChange={vi.fn()} />
    </AppFooterAppearanceProvider>);
    const footer = screen.getByRole("contentinfo", { name: "Bing app navigation" });
    const wrapper = footer.parentElement!;
    rerender(<AppFooterAppearanceProvider value="glass">
      <ScreenFooter animated={animated} onSelectedTabChange={vi.fn()} />
    </AppFooterAppearanceProvider>);
    expect(screen.getByRole("contentinfo", { name: "Bing app navigation" })).toBe(footer);
    for (const layer of [wrapper, footer]) {
      if (animated) expect(layer).toHaveAttribute("data-live-motion", "true");
      else expect(layer).not.toHaveAttribute("data-live-motion");
    }
  });
});
