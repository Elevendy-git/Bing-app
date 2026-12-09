import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { IOSHomeIndicator } from "./IOSHomeIndicator";
import { IOSHomeIndicatorOverview, IOSKeyboardOverview } from "../IOSNative/IOSNative.examples";
import styles from "./IOSHomeIndicator.module.css";

afterEach(cleanup);

describe("IOSHomeIndicator", () => {
  it("keeps the safe-area element while hiding App artwork by default", () => {
    const { container, rerender } = render(<IOSHomeIndicator placement="overlay" appearance="dark" />);
    const safeArea = container.querySelector("[data-ios-home-indicator]")!;
    expect(safeArea).toHaveClass(styles.root, styles.overlay);
    expect(safeArea).toHaveAttribute("data-ios-appearance", "dark");
    expect(safeArea).toHaveAttribute("aria-hidden", "true");
    expect(safeArea).toBeEmptyDOMElement();

    rerender(<IOSHomeIndicator placement="overlay" appearance="dark" visible />);
    expect(container.querySelector("[data-ios-home-indicator]")).toBe(safeArea);
    expect(safeArea.querySelector("span")).toHaveClass(styles.bar);

    rerender(<IOSHomeIndicator placement="overlay" appearance="dark" />);
    expect(container.querySelector("[data-ios-home-indicator]")).toBe(safeArea);
    expect(safeArea).toHaveClass(styles.root, styles.overlay);
    expect(safeArea).toBeEmptyDOMElement();
  });

  it("starts Library artwork hidden and preserves the explicit visibility control", () => {
    const { container } = render(<IOSHomeIndicatorOverview />);
    const safeArea = container.querySelector("[data-ios-home-indicator]")!;
    const control = screen.getByRole("combobox", { name: "Indicator" });
    expect(control).toHaveValue("false");
    expect(safeArea).toBeEmptyDOMElement();
    fireEvent.change(control, { target: { value: "true" } });
    expect(safeArea.querySelector("span")).toHaveClass(styles.bar);
    fireEvent.change(control, { target: { value: "false" } });
    expect(container.querySelector("[data-ios-home-indicator]")).toBe(safeArea);
    expect(safeArea).toBeEmptyDOMElement();
  });

  it("also starts the Library keyboard without indicator artwork", () => {
    const { container } = render(<IOSKeyboardOverview />);
    const control = screen.getByRole("combobox", { name: "Home indicator" });
    expect(control).toHaveValue("false");
    expect(container.querySelector("[data-ios-home-indicator] span")).toBeNull();
    fireEvent.change(control, { target: { value: "true" } });
    expect(container.querySelector("[data-ios-home-indicator] span")).toHaveClass(styles.bar);
  });
});
