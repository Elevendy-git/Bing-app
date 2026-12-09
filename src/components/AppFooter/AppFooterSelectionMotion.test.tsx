import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { MotionValue } from "motion/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SelectableFooterDestination } from "./AppFooter";
import { AppFooterSelectionMotionProvider, useAppFooterSelectionMotion } from "./AppFooterSelectionMotion";
import { iosMotion } from "../../motion/iosMotion";
import { AppFooter } from "./AppFooter";

const motion = vi.hoisted(() => ({ animate: vi.fn(), reduced: false }));
vi.mock("motion/react", async importOriginal => ({
  ...await importOriginal<typeof import("motion/react")>(),
  animate: motion.animate,
  useReducedMotion: () => motion.reduced,
}));

const observed = new Map<string, MotionValue<number> | undefined>();
function Probe({ name }: { name: string }) {
  observed.set(name, useAppFooterSelectionMotion());
  return null;
}
const tree = (destination?: SelectableFooterDestination) => <AppFooterSelectionMotionProvider destination={destination}>
  <Probe name="home" /><Probe name="recent" />
</AppFooterSelectionMotionProvider>;

beforeEach(() => {
  observed.clear();
  motion.reduced = false;
  motion.animate.mockReset().mockImplementation(() => ({ stop: vi.fn() }));
});
afterEach(cleanup);

describe("shared AppFooter selection motion", () => {
  it("paints the same intermediate lens position in both fixed-selection page footers", async () => {
    const { container } = render(<AppFooterSelectionMotionProvider destination="home">
      <Probe name="timeline" />
      <AppFooter variant="glass" animated selectedTab="home" />
      <AppFooter variant="glass" animated selectedTab="collections" />
    </AppFooterSelectionMotionProvider>);
    const progress = observed.get("timeline")!;
    act(() => progress.set(0.4));
    await waitFor(() => {
      const positions = [...container.querySelectorAll<HTMLElement>("footer nav > span:first-child")]
        .map(lens => lens.style.getPropertyValue("--gnrc-footer-selection-progress"));
      expect(positions).toEqual(["0.4", "0.4"]);
    });
    act(() => progress.set(0.25));
    await waitFor(() => {
      for (const lens of container.querySelectorAll<HTMLElement>("footer nav > span:first-child")) {
        expect(lens.style.getPropertyValue("--gnrc-footer-selection-progress")).toBe("0.25");
      }
    });
  });

  it("moves both retained screen lenses on the same timeline and reverses from the current pose", () => {
    const { rerender } = render(tree("home"));
    const progress = observed.get("home")!;
    expect(observed.get("recent")).toBe(progress);
    expect(progress.get()).toBe(0);
    expect(motion.animate).not.toHaveBeenCalled();

    rerender(tree("collections"));
    expect(motion.animate).toHaveBeenLastCalledWith(progress, 1, iosMotion.footerSelection);
    const forward = motion.animate.mock.results.at(-1)!.value;
    act(() => progress.set(0.42)); // An interrupted frame of the shared spring.
    rerender(tree("home"));
    expect(forward.stop).toHaveBeenCalledOnce();
    expect(observed.get("recent")).toBe(progress);
    expect(progress.get()).toBe(0.42);
    expect(motion.animate).toHaveBeenLastCalledWith(progress, 0, iosMotion.footerSelection);
  });

  it("holds while another navigation surface owns the screen and paints the correct selection on return", () => {
    const { rerender } = render(tree("collections"));
    const progress = observed.get("home")!;
    expect(progress.get()).toBe(1);
    act(() => progress.set(0.6));
    rerender(tree());
    expect(progress.get()).toBe(0.6);
    rerender(tree("home"));
    expect(observed.get("home")).toBe(progress);
    expect(progress.get()).toBe(0);
    rerender(tree());
    rerender(tree("collections"));
    expect(progress.get()).toBe(1);
    expect(motion.animate).not.toHaveBeenCalled();
  });

  it("changes roots immediately with reduced motion", () => {
    motion.reduced = true;
    const { rerender } = render(tree("home"));
    const progress = observed.get("home")!;
    rerender(tree("collections"));
    expect(progress.get()).toBe(1);
    rerender(tree("home"));
    expect(progress.get()).toBe(0);
    expect(motion.animate).not.toHaveBeenCalled();
  });
});
