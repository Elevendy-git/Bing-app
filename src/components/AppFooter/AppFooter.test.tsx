import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppFooter } from "./AppFooter";
import styles from "./AppFooter.module.css";

afterEach(cleanup);

describe("AppFooter", () => {
  it("renders the exact three-destination footer with Home selected", () => {
    render(<AppFooter />);

    const footer = screen.getByRole("contentinfo", {
      name: "Bing app navigation",
    });
    expect(footer).toBeInTheDocument();
    expect(footer).toHaveAttribute("data-footer-appearance", "standard");
    expect(footer).not.toHaveAttribute("data-live-motion");
    expect(footer.children).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Home" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Home" })).toHaveAttribute(
      "data-destination",
      "home",
    );
    expect(
      screen.getByRole("button", { name: "Home" }).querySelector("svg"),
    ).toHaveAttribute("data-icon-variant", "filled");
    expect(screen.queryByRole("button", { name: "Copilot" })).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Copilot" })).toHaveAttribute(
      "data-state",
      "single",
    );
    expect(screen.getByRole("img", { name: "Copilot" })).toHaveAttribute(
      "data-destination",
      "copilot",
    );
    expect(
      screen.getByRole("img", { name: "Copilot" }).querySelector("img"),
    ).toHaveAttribute("data-icon-variant", "single");
    expect(screen.getByRole("button", { name: "Collections" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Collections" }).querySelector("svg"),
    ).toHaveAttribute("data-icon-variant", "regular");
  });

  it("switches the selected state when an action is clicked", () => {
    render(<AppFooter />);

    fireEvent.click(screen.getByRole("button", { name: "Collections" }));

    expect(screen.getByRole("button", { name: "Collections" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      screen.getByRole("button", { name: "Collections" }).querySelector("svg"),
    ).toHaveAttribute("data-icon-variant", "filled");
    expect(screen.getByRole("button", { name: "Home" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(
      screen.getByRole("button", { name: "Home" }).querySelector("svg"),
    ).toHaveAttribute("data-icon-variant", "regular");
  });

  it("supports controlled selection", () => {
    const onSelectedTabChange = vi.fn();
    render(
      <AppFooter selectedTab="collections" onSelectedTabChange={onSelectedTabChange} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Home" }));

    expect(onSelectedTabChange).toHaveBeenCalledWith("home");
    expect(screen.getByRole("button", { name: "Collections" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      screen.getByRole("button", { name: "Collections" }).querySelector("svg"),
    ).toHaveAttribute("data-icon-variant", "filled");
  });

  it("keeps glass navigation selection and callbacks when changing appearance", () => {
    const onSelectedTabChange = vi.fn();
    const { rerender } = render(<AppFooter variant="glass" labels={{ collections: "Recent" }}
      onSelectedTabChange={onSelectedTabChange} />);
    const footer = screen.getByRole("contentinfo", { name: "Bing app navigation" });
    const home = screen.getByRole("button", { name: "Home" });
    const recent = screen.getByRole("button", { name: "Recent" });

    expect(footer).toHaveAttribute("data-footer-appearance", "glass");
    expect(home).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("button", { name: "Copilot" })).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Copilot" })).toHaveAttribute("data-state", "single");
    fireEvent.click(recent);
    expect(onSelectedTabChange).toHaveBeenLastCalledWith("collections");
    expect(recent).toHaveAttribute("aria-current", "page");
    expect(home).not.toHaveAttribute("aria-current");

    rerender(<AppFooter variant="standard" labels={{ collections: "Recent" }}
      onSelectedTabChange={onSelectedTabChange} />);
    expect(screen.getByRole("button", { name: "Recent" })).toBe(recent);
    expect(recent).toHaveAttribute("aria-current", "page");
    expect(footer).toHaveAttribute("data-footer-appearance", "standard");
    fireEvent.click(home);
    expect(onSelectedTabChange.mock.calls).toEqual([["collections"], ["home"]]);
    expect(home).toHaveAttribute("aria-current", "page");
  });

  it("lets the host retain controlled glass selection until its state changes", () => {
    const onSelectedTabChange = vi.fn();
    const { rerender } = render(<AppFooter variant="glass" selectedTab="collections"
      onSelectedTabChange={onSelectedTabChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    expect(onSelectedTabChange).toHaveBeenCalledExactlyOnceWith("home");
    expect(screen.getByRole("button", { name: "Collections" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Home" })).not.toHaveAttribute("aria-current");

    rerender(<AppFooter variant="glass" selectedTab="home" onSelectedTabChange={onSelectedTabChange} />);
    expect(screen.getByRole("button", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Collections" })).not.toHaveAttribute("aria-current");
  });

  it.each([false, true])("honors animated=%s independently of navigation callbacks", animated => {
    render(<AppFooter variant="glass" animated={animated}
      onSelectedTabChange={animated ? undefined : vi.fn()} />);
    const footer = screen.getByRole("contentinfo", { name: "Bing app navigation" });
    if (animated) expect(footer).toHaveAttribute("data-live-motion", "true");
    else expect(footer).not.toHaveAttribute("data-live-motion");
  });

  it("retains its material, actions and icon layers through immediate appearance reversals", () => {
    const { rerender } = render(<AppFooter variant="standard" animated />);
    const footer = screen.getByRole("contentinfo", { name: "Bing app navigation" });
    const material = footer.querySelector(`.${styles.material}`);
    const navigation = screen.getByRole("navigation", { name: "Bing app navigation" });
    const home = screen.getByRole("button", { name: "Home" });
    const homeIcons = Array.from(home.querySelectorAll("svg"));
    expect(material).toBeInTheDocument();
    expect(homeIcons).toHaveLength(2);

    // Reverse before any animation frame can settle. CSS can continue from its
    // current geometry only while the material and action layers remain mounted.
    for (const variant of ["glass", "standard", "glass"] as const) {
      rerender(<AppFooter variant={variant} animated />);
      expect(screen.getByRole("contentinfo", { name: "Bing app navigation" })).toBe(footer);
      expect(footer).toHaveAttribute("data-footer-appearance", variant);
      expect(footer).toHaveAttribute("data-live-motion", "true");
      expect(footer.querySelector(`.${styles.material}`)).toBe(material);
      expect(screen.getByRole("navigation", { name: "Bing app navigation" })).toBe(navigation);
      expect(screen.getByRole("button", { name: "Home" })).toBe(home);
      expect(Array.from(home.querySelectorAll("svg"))).toEqual(homeIcons);
      expect(footer.querySelectorAll(`.${styles.material}`)).toHaveLength(1);
    }
  });
});
