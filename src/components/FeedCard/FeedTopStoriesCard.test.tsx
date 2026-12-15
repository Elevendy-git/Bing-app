import { act, cleanup, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import type { MotionValue } from "motion/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { iosMotion } from "../../motion/iosMotion";
import type { FeedCardItem } from "./FeedCard";
import { FeedTopStoriesCard } from "./FeedTopStoriesCard";

const stories = (count: number): FeedCardItem[] => Array.from({ length: count }, (_, index) => ({
  title: `Actual story ${index + 1}`, publisher: `Publisher ${index + 1}`, elapsedTime: "1h",
  imageSrc: `https://th.bing.com/story-${index + 1}.jpg`, imageAlt: `Actual photo ${index + 1}`, publisherLogoSrc: null,
}));
const motion = vi.hoisted(() => ({ animate: vi.fn(), reduced: false }));
vi.mock("motion/react", async importOriginal => ({
  ...await importOriginal<typeof import("motion/react")>(),
  animate: motion.animate,
  useReducedMotion: () => motion.reduced,
}));
let viewportWidth = 313;

beforeEach(() => {
  motion.reduced = false;
  motion.animate.mockReset().mockReturnValue({ stop: vi.fn() });
  viewportWidth = 313;
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
    return this.getAttribute("aria-label") === "Top stories pages" ? viewportWidth : 0;
  });
  if (typeof PointerEvent === "undefined") {
    vi.stubGlobal("PointerEvent", class extends MouseEvent {
      readonly pointerId: number;
      readonly pointerType: string;
      readonly isPrimary: boolean;
      constructor(type: string, properties: PointerEventInit = {}) {
        super(type, properties);
        this.pointerId = properties.pointerId ?? 0;
        this.pointerType = properties.pointerType ?? "";
        this.isPrimary = properties.isPrimary ?? false;
      }
    });
  }
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

function viewportInput(scale = 1, pointerType = "mouse") {
  const viewport = screen.getByRole("group", { name: "Top stories pages" });
  const captured = new Set<number>();
  vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, right: viewportWidth * scale, bottom: 300 * scale,
    width: viewportWidth * scale, height: 300 * scale, toJSON: () => ({}),
  });
  const setPointerCapture = vi.fn((id: number) => { captured.add(id); });
  const releasePointerCapture = vi.fn((id: number) => { captured.delete(id); });
  Object.defineProperties(viewport, {
    setPointerCapture: { configurable: true, value: setPointerCapture },
    hasPointerCapture: { configurable: true, value: (id: number) => captured.has(id) },
    releasePointerCapture: { configurable: true, value: releasePointerCapture },
  });
  const pointer = (
    type: "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel" | "lostPointerCapture",
    clientX: number,
    clientY = 100,
    properties: PointerEventInit = {},
    target: HTMLElement = viewport,
  ) => {
    const event = createEvent[type](target, {
      pointerId: 1, pointerType, isPrimary: true, button: 0,
      clientX, clientY, bubbles: true, cancelable: true, ...properties,
    });
    fireEvent(target, event);
    return event;
  };
  const wheel = (properties: WheelEventInit) => {
    const event = createEvent.wheel(viewport, { bubbles: true, cancelable: true, ...properties });
    fireEvent(viewport, event);
    return event;
  };
  return { viewport, pointer, wheel, setPointerCapture, releasePointerCapture, captured };
}

function animatedViewport(scale = 1, pointerType = "mouse", initialPage = 0) {
  const input = viewportInput(scale, pointerType);
  // Obtain the shared track value from a real navigation spring. Mocked springs
  // stay at their drawn position until a test explicitly completes them.
  fireEvent.click(screen.getByRole("button", { name: "Go to Top stories page 2" }));
  const x = motion.animate.mock.lastCall![0] as MotionValue<number>;
  fireEvent.click(screen.getByRole("button", { name: `Go to Top stories page ${initialPage + 1}` }));
  act(() => x.set(-initialPage * (viewportWidth + 12)));
  motion.animate.mockClear();
  const completeSpring = () => {
    const target = motion.animate.mock.lastCall?.[1];
    if (typeof target === "number") act(() => x.set(target));
  };
  return { ...input, x, completeSpring };
}

function expectSpring(x: MotionValue<number>, target: number) {
  expect(motion.animate).toHaveBeenLastCalledWith(x, expect.any(Number), iosMotion.carousel);
  expect(motion.animate.mock.lastCall![1]).toBeCloseTo(target);
}

describe("Top stories composite card", () => {
  it("keeps the Figma specimen passive with its three correct publisher marks and five visual markers", () => {
    const { container } = render(<FeedTopStoriesCard />);
    expect(screen.getByRole("heading", { name: "Top stories" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "This L.A. Taqueria Makes Magic With Smoke and Salsa" })).toBeVisible();
    const card = screen.getByRole("article", { name: "Top stories" });
    expect(within(card).getAllByRole("article")).toHaveLength(3);
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
    expect(container.querySelectorAll("[data-top-stories-page-marker]")).toHaveLength(5);
    expect(container.querySelectorAll('img[alt=""]')).toHaveLength(3);
    for (const publisher of ["AP News", "NBC", "ESPN"]) expect(within(card).getByText(publisher)).toBeVisible();
  });

  it("derives distinct live pages and uses the news carousel spring and page gap for buttons and keys", () => {
    render(<FeedTopStoriesCard items={stories(8)} />);
    const viewport = screen.getByRole("group", { name: "Top stories pages" });
    expect(screen.getAllByRole("button", { name: /^Go to Top stories page/ })).toHaveLength(3);
    expect(screen.getByRole("heading", { name: "Actual story 1" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Actual story 4" })).not.toBeInTheDocument();
    expect(motion.animate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Go to Top stories page 2" }));
    const x = motion.animate.mock.lastCall![0] as MotionValue<number>;
    expectSpring(x, -325);
    expect(screen.getByRole("group", { name: "Top stories page 2 of 3" })).toBeVisible();
    expect(screen.getByText("Actual story 1").closest('[aria-hidden="true"]')).toHaveAttribute("inert");
    act(() => x.set(-325));
    fireEvent.keyDown(viewport, { key: "End" });
    expectSpring(x, -650);
    expect(screen.getByRole("heading", { name: "Actual story 8" })).toBeVisible();
    expect(screen.getAllByText("Actual story 8")).toHaveLength(1);
    act(() => x.set(-650));
    fireEvent.keyDown(viewport, { key: "ArrowLeft" });
    expectSpring(x, -325);
    expect(screen.getByRole("button", { name: "Go to Top stories page 2" })).toHaveAttribute("aria-current", "true");
    act(() => x.set(-325));
    fireEvent.keyDown(viewport, { key: "Home" });
    expectSpring(x, 0);
    act(() => x.set(0));
    fireEvent.keyDown(viewport, { key: "ArrowRight" });
    expectSpring(x, -325);
    expect(screen.getByRole("button", { name: "Go to Top stories page 2" })).toHaveAttribute("aria-current", "true");
  });

  it("caps live pages at five without padding or repeating stories", () => {
    render(<FeedTopStoriesCard items={stories(17)} />);
    expect(screen.getAllByRole("button", { name: /^Go to Top stories page/ })).toHaveLength(5);
    fireEvent.click(screen.getByRole("button", { name: "Go to Top stories page 5" }));
    expect(screen.getByRole("heading", { name: "Actual story 15" })).toBeVisible();
    expect(screen.queryByText("Actual story 16")).not.toBeInTheDocument();
    expect(screen.getAllByText("Actual story 1")).toHaveLength(1);
  });

  it("opens only supplied HTTP articles and preserves dynamic focal points and explicit missing logos", () => {
    const items = stories(3);
    items[0] = { ...items[0], url: "https://www.msn.com/news/story", imagePosition: "37% 22%", publisherLogoSrc: "https://th.bing.com/publisher.png" };
    items[1] = { ...items[1], url: "javascript:alert(1)" };
    const onOpenArticle = vi.fn();
    render(<FeedTopStoriesCard items={items} onOpenArticle={onOpenArticle} />);
    fireEvent.click(screen.getByRole("button", { name: "Actual story 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Open article image: Actual story 1" }));
    expect(onOpenArticle).toHaveBeenCalledTimes(2);
    expect(onOpenArticle).toHaveBeenLastCalledWith({ url: items[0].url, title: items[0].title });
    expect(screen.getByRole("img", { name: "Actual photo 1" })).toHaveStyle({ objectPosition: "37% 22%" });
    expect(screen.queryByRole("button", { name: "Actual story 2" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("article", { name: "Actual story 3" })).getAllByRole("img")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "More options" })).not.toBeInTheDocument();
  });

  it("does not replace an explicitly empty live list with Figma stories", () => {
    const { container } = render(<FeedTopStoriesCard items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it.each(["mouse", "touch"])("normalizes scaled %s drags, resolves layout-pixel intent and keeps its horizontal lock", pointerType => {
    render(<FeedTopStoriesCard items={stories(9)} />);
    const { pointer, x, completeSpring, setPointerCapture, releasePointerCapture } = animatedViewport(0.5, pointerType);
    pointer("pointerDown", 200);
    pointer("pointerMove", 198); // Two screen pixels are four phone-layout pixels.
    pointer("pointerMove", 197); // Exactly six layout pixels still count as a tap.
    expect(setPointerCapture).not.toHaveBeenCalled();
    expect(x.get()).toBeCloseTo(0);
    pointer("pointerMove", 196.5);
    expect(setPointerCapture).toHaveBeenCalledWith(1);
    expect(x.get()).toBe(-7);
    pointer("pointerMove", 165);
    expect(x.get()).toBe(-70);
    pointer("pointerMove", 160, 10); // A later vertical turn keeps horizontal intent.
    expect(x.get()).toBe(-80);
    pointer("pointerUp", 160, 10);
    expect(releasePointerCapture).toHaveBeenCalledWith(1);
    expectSpring(x, -325);
    expect(screen.getByRole("button", { name: "Go to Top stories page 2" })).toHaveAttribute("aria-current", "true");

    completeSpring();
    pointer("pointerDown", 100);
    pointer("pointerMove", 135);
    expect(x.get()).toBe(-255);
    pointer("pointerUp", 135);
    expectSpring(x, 0);
    expect(screen.getByRole("button", { name: "Go to Top stories page 1" })).toHaveAttribute("aria-current", "true");
  });

  it.each([{ width: 313, threshold: 56 }, { width: 200, threshold: 36 }])("uses the page threshold for a $width px viewport", ({ width, threshold }) => {
    viewportWidth = width;
    render(<FeedTopStoriesCard items={stories(6)} />);
    const { pointer, x, completeSpring } = animatedViewport();
    pointer("pointerDown", 200);
    pointer("pointerMove", 200 - threshold + 1);
    expect(x.get()).toBe(-(threshold - 1));
    pointer("pointerUp", 200 - threshold + 1);
    expectSpring(x, 0);
    expect(screen.getByRole("button", { name: "Go to Top stories page 1" })).toHaveAttribute("aria-current", "true");

    completeSpring();
    pointer("pointerDown", 200);
    pointer("pointerMove", 200 - threshold);
    pointer("pointerUp", 200 - threshold);
    expectSpring(x, -(width + 12));
    expect(screen.getByRole("button", { name: "Go to Top stories page 2" })).toHaveAttribute("aria-current", "true");
  });

  it.each(["mouse", "touch"])("advances at most one page after a long %s drag", pointerType => {
    render(<FeedTopStoriesCard items={stories(12)} />);
    const { pointer, x } = animatedViewport(1, pointerType);
    pointer("pointerDown", 900);
    pointer("pointerMove", 150);
    expect(x.get()).toBe(-750);
    pointer("pointerUp", 150);
    expectSpring(x, -325);
    expect(screen.getByRole("button", { name: "Go to Top stories page 2" })).toHaveAttribute("aria-current", "true");
  });

  it("uses the news carousel's resistance at both ends and springs back to the edge", () => {
    render(<FeedTopStoriesCard items={stories(12)} />);
    const { pointer, x, completeSpring } = animatedViewport();
    pointer("pointerDown", 100);
    pointer("pointerMove", 200);
    expect(x.get()).toBeCloseTo(28);
    pointer("pointerUp", 200);
    expectSpring(x, 0);
    completeSpring();

    fireEvent.click(screen.getByRole("button", { name: "Go to Top stories page 4" }));
    completeSpring();
    pointer("pointerDown", 200);
    pointer("pointerMove", 100);
    expect(x.get()).toBeCloseTo(-1003); // Last page is -(313 + 12) * 3, plus 28px resistance.
    pointer("pointerUp", 100);
    expectSpring(x, -975);
    expect(screen.getByRole("button", { name: "Go to Top stories page 4" })).toHaveAttribute("aria-current", "true");
  });

  it.each(["pointerCancel", "lostPointerCapture"] as const)("returns a %s gesture to its starting page and accepts the next drag", end => {
    render(<FeedTopStoriesCard items={stories(9)} />);
    const { pointer, x, completeSpring, captured } = animatedViewport(1, "mouse", 1);
    pointer("pointerDown", 200);
    pointer("pointerMove", 100);
    expect(x.get()).toBe(-425);
    if (end === "lostPointerCapture") captured.delete(1);
    pointer(end, 100);
    expectSpring(x, -325);
    expect(screen.getByRole("button", { name: "Go to Top stories page 2" })).toHaveAttribute("aria-current", "true");
    expect(captured.size).toBe(0);

    completeSpring();
    pointer("pointerDown", 200);
    pointer("pointerMove", 100);
    pointer("pointerUp", 100);
    expectSpring(x, -650);
    expect(screen.getByRole("button", { name: "Go to Top stories page 3" })).toHaveAttribute("aria-current", "true");
  });

  it.each(["mouse", "touch"])("leaves a vertical %s gesture to the feed for its entire press", pointerType => {
    render(<FeedTopStoriesCard items={stories(9)} />);
    const { pointer, x, setPointerCapture } = animatedViewport(1, pointerType);
    pointer("pointerDown", 200);
    expect(pointer("pointerMove", 198, 112).defaultPrevented).toBe(false);
    expect(pointer("pointerMove", 100, 112).defaultPrevented).toBe(false);
    pointer("pointerUp", 100, 112);
    expect(setPointerCapture).not.toHaveBeenCalled();
    expect(x.get()).toBeCloseTo(0);
    expect(motion.animate).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Go to Top stories page 1" })).toHaveAttribute("aria-current", "true");
  });

  it("re-grabs from the currently drawn position and settles relative to that visible page", () => {
    render(<FeedTopStoriesCard items={stories(9)} />);
    const { pointer, x } = animatedViewport(0.5);
    fireEvent.click(screen.getByRole("button", { name: "Go to Top stories page 3" }));
    expectSpring(x, -650);
    act(() => x.set(-100)); // Interrupted while the spring still shows the first page.
    const stop = vi.spyOn(x, "stop");
    pointer("pointerDown", 180);
    expect(stop).toHaveBeenCalled();
    expect(x.get()).toBe(-100);
    pointer("pointerMove", 145);
    expect(x.get()).toBe(-170);
    pointer("pointerUp", 145);
    expectSpring(x, -325);
    expect(screen.getByRole("button", { name: "Go to Top stories page 2" })).toHaveAttribute("aria-current", "true");
  });

  it.each(["tap", "vertical"])("resumes its pending target when a %s interrupts the spring", gesture => {
    render(<FeedTopStoriesCard items={stories(9)} />);
    const { pointer, x } = animatedViewport();
    fireEvent.click(screen.getByRole("button", { name: "Go to Top stories page 3" }));
    act(() => x.set(-100));
    motion.animate.mockClear();
    pointer("pointerDown", 200);
    pointer("pointerMove", 198, gesture === "vertical" ? 200 : 101);
    expect(x.get()).toBe(-100);
    pointer("pointerUp", 198);
    expectSpring(x, -650);
    expect(screen.getByRole("button", { name: "Go to Top stories page 3" })).toHaveAttribute("aria-current", "true");
  });

  it("suppresses a dragged article click while preserving ordinary, keyboard and subsequent touch clicks", () => {
    const items = stories(6).map((story, index) => ({ ...story, url: `https://www.msn.com/news/story-${index + 1}` }));
    const onOpenArticle = vi.fn();
    render(<FeedTopStoriesCard items={items} onOpenArticle={onOpenArticle} />);
    const { pointer, completeSpring } = animatedViewport();
    const headline = screen.getByRole("button", { name: "Actual story 1" });
    fireEvent.click(screen.getByRole("button", { name: "Open article image: Actual story 1" }), { detail: 1 });
    expect(onOpenArticle).toHaveBeenCalledTimes(1);

    pointer("pointerDown", 200, 100, {}, headline);
    pointer("pointerMove", 180);
    pointer("pointerUp", 180);
    completeSpring();
    fireEvent.click(headline, { detail: 1 });
    expect(onOpenArticle).toHaveBeenCalledTimes(1);
    fireEvent.click(headline, { detail: 0 });
    expect(onOpenArticle).toHaveBeenCalledTimes(2);

    pointer("pointerDown", 200, 100, {}, headline);
    pointer("pointerUp", 200, 100, {}, headline);
    fireEvent.click(headline, { detail: 1 });
    expect(onOpenArticle).toHaveBeenCalledTimes(3);

    pointer("pointerDown", 200);
    pointer("pointerMove", 180);
    pointer("pointerUp", 180);
    completeSpring();
    pointer("pointerDown", 200, 100, { pointerType: "touch" }, headline);
    pointer("pointerUp", 200, 100, { pointerType: "touch" }, headline);
    fireEvent.click(headline, { detail: 1 });
    expect(onOpenArticle).toHaveBeenCalledTimes(4);
    expect(onOpenArticle).toHaveBeenLastCalledWith({ url: items[0].url, title: items[0].title });
  });

  it("ignores secondary mouse drags", () => {
    render(<FeedTopStoriesCard items={stories(6)} />);
    const { pointer, x, setPointerCapture } = animatedViewport();
    pointer("pointerDown", 200, 100, { button: 2 });
    pointer("pointerMove", 100, 100, { button: 2 });
    pointer("pointerUp", 100, 100, { button: 2 });
    expect(x.get()).toBeCloseTo(0);
    expect(motion.animate).not.toHaveBeenCalled();
    expect(setPointerCapture).not.toHaveBeenCalled();
  });

  it("accepts a fresh article click after a drag is followed by shrinking to one page", () => {
    const items = stories(6).map((story, index) => ({ ...story, url: `https://www.msn.com/news/story-${index + 1}` }));
    const onOpenArticle = vi.fn();
    const { rerender } = render(<FeedTopStoriesCard items={items} onOpenArticle={onOpenArticle} />);
    const { pointer, completeSpring } = animatedViewport();
    pointer("pointerDown", 200);
    pointer("pointerMove", 180);
    pointer("pointerUp", 180);
    completeSpring();
    fireEvent.click(screen.getByRole("button", { name: "Actual story 1" }), { detail: 1 });
    expect(onOpenArticle).not.toHaveBeenCalled();

    rerender(<FeedTopStoriesCard items={items.slice(0, 3)} onOpenArticle={onOpenArticle} />);
    const headline = screen.getByRole("button", { name: "Actual story 1" });
    pointer("pointerDown", 200, 100, {}, headline);
    pointer("pointerUp", 200, 100, {}, headline);
    fireEvent.click(headline, { detail: 1 });
    expect(onOpenArticle).toHaveBeenCalledExactlyOnceWith({ url: items[0].url, title: items[0].title });
  });

  it("keeps a single page passive to dragging", () => {
    render(<FeedTopStoriesCard items={stories(3)} />);
    const { pointer, setPointerCapture } = viewportInput();
    pointer("pointerDown", 200);
    expect(pointer("pointerMove", 100).defaultPrevented).toBe(false);
    pointer("pointerUp", 100);
    expect(motion.animate).not.toHaveBeenCalled();
    expect(setPointerCapture).not.toHaveBeenCalled();
  });

  it("changes pages directly under reduced motion for buttons, keyboard and touch", () => {
    motion.reduced = true;
    render(<FeedTopStoriesCard items={stories(9)} />);
    const { viewport, pointer } = viewportInput(1, "touch");
    fireEvent.click(screen.getByRole("button", { name: "Go to Top stories page 2" }));
    expect(screen.getByRole("group", { name: "Top stories page 2 of 3" })).toBeVisible();
    fireEvent.keyDown(viewport, { key: "End" });
    expect(screen.getByRole("group", { name: "Top stories page 3 of 3" })).toBeVisible();
    fireEvent.keyDown(viewport, { key: "Home" });
    expect(screen.getByRole("group", { name: "Top stories page 1 of 3" })).toBeVisible();
    pointer("pointerDown", 200);
    pointer("pointerMove", 100);
    pointer("pointerUp", 100);
    expect(screen.getByRole("group", { name: "Top stories page 2 of 3" })).toBeVisible();
    expect(motion.animate).not.toHaveBeenCalled();
  });

  it("accumulates horizontal wheel input and ignores the remaining inertia until the burst is quiet", () => {
    vi.useFakeTimers();
    render(<FeedTopStoriesCard items={stories(12)} />);
    const { wheel, x } = animatedViewport();
    expect(wheel({ deltaX: 20, deltaY: 1 }).defaultPrevented).toBe(true);
    wheel({ deltaX: 20, deltaY: 1 });
    expect(motion.animate).not.toHaveBeenCalled();
    wheel({ deltaX: 20, deltaY: 1 });
    expectSpring(x, -325);
    expect(screen.getByRole("button", { name: "Go to Top stories page 2" })).toHaveAttribute("aria-current", "true");
    wheel({ deltaX: 200 });
    vi.advanceTimersByTime(159);
    wheel({ deltaX: 200 });
    expect(motion.animate).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(161);
    wheel({ deltaX: 60 });
    expect(motion.animate).toHaveBeenCalledTimes(2);
    expectSpring(x, -650);
    expect(screen.getByRole("button", { name: "Go to Top stories page 3" })).toHaveAttribute("aria-current", "true");
  });

  it("lets vertical scrolling and pinch pass through and starts a fresh wheel burst after pointer input", () => {
    vi.useFakeTimers();
    render(<FeedTopStoriesCard items={stories(9)} />);
    const { wheel, pointer, x, completeSpring } = animatedViewport();
    expect(wheel({ deltaX: 80, deltaY: 120 }).defaultPrevented).toBe(false);
    expect(wheel({ deltaX: 80, deltaY: 0, ctrlKey: true }).defaultPrevented).toBe(false);
    expect(wheel({ deltaX: 80 }).defaultPrevented).toBe(false); // The vertical burst keeps its axis.
    expect(motion.animate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(161);
    wheel({ deltaX: 60 });
    expectSpring(x, -325);
    completeSpring();
    pointer("pointerDown", 100);
    pointer("pointerUp", 100);
    wheel({ deltaX: 60 });
    expectSpring(x, -650);
    expect(screen.getByRole("button", { name: "Go to Top stories page 3" })).toHaveAttribute("aria-current", "true");
  });

  it.each(["pagination", "keyboard"])("does not reuse pending wheel input after explicit %s navigation", input => {
    vi.useFakeTimers();
    render(<FeedTopStoriesCard items={stories(12)} />);
    const { viewport, wheel, x, completeSpring } = animatedViewport();
    wheel({ deltaX: 20 });
    expect(motion.animate).not.toHaveBeenCalled();
    if (input === "pagination") fireEvent.click(screen.getByRole("button", { name: "Go to Top stories page 2" }));
    else fireEvent.keyDown(viewport, { key: "ArrowRight" });
    expectSpring(x, -325);
    completeSpring();

    wheel({ deltaX: 40 });
    wheel({ deltaX: 100 });
    expect(motion.animate).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Go to Top stories page 2" })).toHaveAttribute("aria-current", "true");
    vi.advanceTimersByTime(161);
    wheel({ deltaX: 60 });
    expect(motion.animate).toHaveBeenCalledTimes(2);
    expectSpring(x, -650);
    expect(screen.getByRole("button", { name: "Go to Top stories page 3" })).toHaveAttribute("aria-current", "true");
  });
});
