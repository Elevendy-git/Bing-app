import { useRef } from "react";
import { act, cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { iosFeedVideoEdge } from "../../motion/iosMotion";
import { useFeedVideoEdgeBounce } from "./useFeedVideoEdgeBounce";

const motion = vi.hoisted(() => ({ animate: vi.fn(), reduced: false }));
vi.mock("motion/react", async importOriginal => ({
  ...await importOriginal<typeof import("motion/react")>(),
  animate: motion.animate,
  useReducedMotion: () => motion.reduced,
}));

type ReturnAnimation = { from: number; to: number; options: { onUpdate: (value: number) => void; onComplete?: () => void }; stop: ReturnType<typeof vi.fn> };
let animations: ReturnAnimation[];
const changed = vi.fn();

function Harness({ initial = 0, enabled = true, label = "Shorts edge" }: { initial?: number; enabled?: boolean; label?: string }) {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  useFeedVideoEdgeBounce(rowRef, trackRef, changed, enabled);
  return <div role="group" aria-label={label} ref={node => {
    rowRef.current = node;
    if (!node || node.hasAttribute("data-ready")) return;
    node.setAttribute("data-ready", "true");
    let position = initial;
    Object.defineProperties(node, {
      scrollLeft: { configurable: true, get: () => position, set: (value: number) => { position = value; } },
      clientWidth: { configurable: true, value: 350 },
      scrollWidth: { configurable: true, value: 1060 },
    });
  }}>
    <div data-video-track ref={trackRef}><article>Video preview</article></div>
  </div>;
}

function wheel(row: HTMLElement, deltaX: number, deltaY = 0, ctrlKey = false) {
  const event = createEvent.wheel(row, { deltaX, deltaY, ctrlKey, bubbles: true, cancelable: true });
  fireEvent(row, event);
  return event;
}
const pull = (row: HTMLElement) => Number(row.dataset.videoEdgePull || 0);
const track = (row: HTMLElement) => row.querySelector<HTMLElement>("[data-video-track]")!;
function paintedShift(row: HTMLElement) {
  const transform = track(row).style.transform;
  return !transform || transform === "none" ? 0 : parseFloat(transform.slice(transform.indexOf("(") + 1));
}
function finish(animation: ReturnAnimation) {
  act(() => { animation.options.onUpdate(animation.to); animation.options.onComplete?.(); });
}
function startReturn(row: HTMLElement) {
  wheel(row, -100);
  act(() => vi.advanceTimersByTime(iosFeedVideoEdge.wheelIdleMs));
  const animation = animations.at(-1)!;
  act(() => animation.options.onUpdate(12));
  return animation;
}

beforeEach(() => {
  vi.useFakeTimers();
  animations = [];
  changed.mockReset();
  motion.reduced = false;
  motion.animate.mockReset().mockImplementation((from: number, to: number, options: ReturnAnimation["options"]) => {
    const animation = { from, to, options, stop: vi.fn() };
    animations.push(animation);
    return animation;
  });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); motion.reduced = false; });

describe("Native Shorts scrolling with a leading-edge bounce", () => {
  it("leaves wheel scrolling in the middle to the browser without snapping its native offset", () => {
    render(<Harness initial={172} />);
    const row = screen.getByRole("group", { name: "Shorts edge" });
    expect(wheel(row, 60).defaultPrevented).toBe(false);
    expect(row.scrollLeft).toBe(172);
    // JSDOM has no native wheel scrolling; report the position the browser would reach.
    row.scrollLeft = 232;
    fireEvent.scroll(row);
    act(() => vi.advanceTimersByTime(iosFeedVideoEdge.wheelIdleMs * 2));
    expect(row.scrollLeft).toBe(232);
    expect(paintedShift(row)).toBe(0);
    expect(motion.animate).not.toHaveBeenCalled();
  });

  it("consumes only the distance beyond the start and animates the track without moving native scroll", () => {
    render(<><Harness initial={20} label="Crossing start" /><Harness label="At start" /></>);
    const crossing = screen.getByRole("group", { name: "Crossing start" });
    const atStart = screen.getByRole("group", { name: "At start" });
    expect(wheel(crossing, -50).defaultPrevented).toBe(true);
    expect(wheel(atStart, -30).defaultPrevented).toBe(true);
    expect(crossing.scrollLeft).toBe(0);
    expect(atStart.scrollLeft).toBe(0);
    const stretch = pull(crossing);
    expect(stretch).toBeGreaterThan(0);
    expect(stretch).toBeLessThan(iosFeedVideoEdge.maxPull);
    expect(stretch).toBeCloseTo(pull(atStart));
    expect(paintedShift(crossing)).toBeCloseTo(stretch);
    expect(motion.animate).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(iosFeedVideoEdge.wheelIdleMs - 1));
    expect(motion.animate).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(animations).toHaveLength(2);
    expect(animations[0].from).toBeCloseTo(stretch);
    expect(animations[0].to).toBe(0);
    act(() => animations[0].options.onUpdate(stretch / 2));
    expect(crossing.scrollLeft).toBe(0);
    expect(paintedShift(crossing)).toBeCloseTo(stretch / 2);
    act(() => animations[0].options.onUpdate(-2));
    expect(paintedShift(crossing)).toBe(0);
    animations.forEach(finish);
    expect(crossing.scrollLeft).toBe(0);
    expect(atStart.scrollLeft).toBe(0);
    expect(paintedShift(crossing)).toBe(0);
    expect(pull(crossing)).toBe(0);
  });

  it("consumes a reversed wheel from the visible stretch before forwarding its remainder into native scroll", () => {
    render(<Harness />);
    const row = screen.getByRole("group", { name: "Shorts edge" });
    const old = startReturn(row);
    expect(pull(row)).toBe(12);
    expect(wheel(row, 5).defaultPrevented).toBe(true);
    expect(old.stop).toHaveBeenCalledOnce();
    expect(pull(row)).toBeCloseTo(7);
    expect(row.scrollLeft).toBe(0);
    act(() => { old.options.onUpdate(50); old.options.onComplete?.(); });
    expect(pull(row)).toBeCloseTo(7);
    expect(wheel(row, 10).defaultPrevented).toBe(true);
    expect(pull(row)).toBe(0);
    expect(paintedShift(row)).toBe(0);
    expect(row.scrollLeft).toBeCloseTo(3);
    act(() => vi.advanceTimersByTime(iosFeedVideoEdge.wheelIdleMs * 2));
    expect(row.scrollLeft).toBeCloseTo(3);
  });

  it.each(["vertical", "ctrl", "disabled", "reduced motion", "native overscroll"])("does not take over %s input", mode => {
    motion.reduced = mode === "reduced motion";
    const initial = mode === "native overscroll" ? -12 : 0;
    render(<Harness initial={initial} enabled={mode !== "disabled"} />);
    const row = screen.getByRole("group", { name: "Shorts edge" });
    const event = wheel(row, mode === "vertical" ? 0 : -40, mode === "vertical" ? 60 : 0, mode === "ctrl");
    expect(event.defaultPrevented).toBe(false);
    act(() => vi.advanceTimersByTime(iosFeedVideoEdge.wheelIdleMs * 2));
    expect(row.scrollLeft).toBe(initial);
    expect(pull(row)).toBe(0);
    expect(paintedShift(row)).toBe(0);
    expect(motion.animate).not.toHaveBeenCalled();
  });

  it.each([-8, 20])("releases its fallback if the browser reports native scroll at %spx", nativeOffset => {
    render(<Harness />);
    const row = screen.getByRole("group", { name: "Shorts edge" });
    const old = startReturn(row);
    row.scrollLeft = nativeOffset;
    fireEvent.scroll(row);
    expect(old.stop).toHaveBeenCalledOnce();
    expect(pull(row)).toBe(0);
    expect(paintedShift(row)).toBe(0);
    act(() => { old.options.onUpdate(50); old.options.onComplete?.(); });
    expect(row.scrollLeft).toBe(nativeOffset);
    expect(pull(row)).toBe(0);
    expect(paintedShift(row)).toBe(0);
  });
});
