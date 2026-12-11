import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeedVideoCard, FeedVideoGroup, type FeedVideoItem } from "./FeedVideoCard";

const preferences = vi.hoisted(() => ({ reducedMotion: false }));
vi.mock("motion/react", async importOriginal => ({
  ...await importOriginal<typeof import("motion/react")>(),
  useReducedMotion: () => preferences.reducedMotion,
}));

const item: FeedVideoItem = {
  id: "real-video", title: "Real video", publisher: "Real Publisher", publisherLogoSrc: null,
  imageSrc: "https://img-s-msn-com.akamaized.net/poster.jpg", imageAlt: "Real poster",
  url: "https://www.msn.com/en-sg/video/real-video/vi-real-video",
  videoSrc: "https://prod-streaming-video-msn-com.akamaized.net/clip.mp4",
};
const items = Array.from({ length: 3 }, (_, index) => ({ ...item, id: `video-${index}`, title: `Real video ${index}` }));
type Observed = { callback: IntersectionObserverCallback; targets: Set<Element>; disconnected: boolean };
let observers: Observed[];
let paused: WeakMap<HTMLMediaElement, boolean>;
let visibility: DocumentVisibilityState;
const rect = (left = 0, width = 160) => ({ x: left, y: 0, left, right: left + width, top: 0, bottom: 224, width, height: 224, toJSON: () => ({}) });
const callsFor = (method: "play" | "pause", video: HTMLVideoElement) => vi.mocked(HTMLMediaElement.prototype[method]).mock.contexts.filter(context => context === video).length;

async function intersect(video: HTMLVideoElement, ratio: number) {
  const card = video.closest("article");
  const records = observers.filter(observer => !observer.disconnected && [...observer.targets].some(target => target === video || target === card));
  expect(records.length).toBeGreaterThan(0);
  await act(async () => {
    for (const observer of records) {
      const target = [...observer.targets].find(target => target === video || target === card)!;
      observer.callback([{ target, isIntersecting: ratio > 0, intersectionRatio: ratio,
        boundingClientRect: target.getBoundingClientRect() } as IntersectionObserverEntry], {} as IntersectionObserver);
    }
  });
}

beforeEach(() => {
  observers = [];
  paused = new WeakMap();
  visibility = "visible";
  preferences.reducedMotion = false;
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  vi.spyOn(HTMLMediaElement.prototype, "paused", "get").mockImplementation(function (this: HTMLMediaElement) { return paused.get(this) ?? true; });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) { paused.set(this, false); return Promise.resolve(); });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (this: HTMLMediaElement) { paused.set(this, true); });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.getAttribute("role") === "group") return rect(0, 350);
    const card = this.closest<HTMLElement>('[data-feed-card="video"]');
    const row = card?.closest<HTMLElement>('[role="group"]');
    if (card && row) {
      const index = [...row.querySelectorAll('[data-feed-card="video"]')].indexOf(card);
      return rect(index * 172 - row.scrollLeft);
    }
    return rect();
  });
  vi.stubGlobal("IntersectionObserver", class {
    record: Observed;
    constructor(callback: IntersectionObserverCallback) {
      this.record = { callback, targets: new Set(), disconnected: false };
      observers.push(this.record);
    }
    observe(target: Element) { this.record.targets.add(target); }
    unobserve(target: Element) { this.record.targets.delete(target); }
    disconnect() { this.record.disconnected = true; }
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); preferences.reducedMotion = false; });

describe("Autoplay feed video previews", () => {
  it("loops only the first visible card with sound off and retains attribution without playback controls or body actions", async () => {
    const { container } = render(<FeedVideoGroup items={items} />);
    const videos = [...container.querySelectorAll("video")];
    for (const video of videos) await intersect(video, 1);
    expect(callsFor("play", videos[0])).toBe(1);
    expect(callsFor("play", videos[1])).toBe(0);
    expect(callsFor("play", videos[2])).toBe(0);
    expect(videos[0].muted).toBe(true);
    expect(videos[0].loop).toBe(true);
    expect(videos[0].playsInline).toBe(true);
    fireEvent.playing(videos[0]);
    expect(screen.getAllByText("Real Publisher")).toHaveLength(3);
    expect(screen.getByText("Real video 0")).toBeVisible();
    expect(videos.every(video => !video.controls)).toBe(true);
    expect(screen.queryByRole("button", { name: /play video|open video/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("article", { name: "Real video 0" }));
    expect(callsFor("play", videos[0])).toBe(1);
  });

  it("transfers preview playback after horizontal scrolling and pauses when offscreen or covered", async () => {
    const { container, rerender } = render(<FeedVideoGroup items={items} />);
    const videos = [...container.querySelectorAll("video")];
    for (const video of videos) await intersect(video, 1);
    const row = screen.getByRole("group", { name: "Shorts videos" });
    fireEvent.scroll(row, { target: { scrollLeft: 172 } });
    expect(paused.get(videos[0])).toBe(true);
    expect(paused.get(videos[1])).toBe(false);
    expect(callsFor("play", videos[2])).toBe(0);
    await intersect(videos[1], 0);
    expect(paused.get(videos[1])).toBe(true);
    await intersect(videos[1], 1);
    expect(paused.get(videos[1])).toBe(false);
    rerender(<FeedVideoGroup items={items} active={false} />);
    expect(paused.get(videos[1])).toBe(true);
  });

  it("keeps a passive poster when autoplay is denied and falls back to the image on media failure", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValue(new DOMException("Autoplay denied", "NotAllowedError"));
    const { container } = render(<FeedVideoCard item={item} autoPlay />);
    const video = container.querySelector("video")!;
    await intersect(video, 1);
    expect(video).toHaveAttribute("poster", item.imageSrc);
    expect(video.controls).toBe(false);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /play video|open video/i })).not.toBeInTheDocument();
    fireEvent.error(video);
    expect(screen.getByRole("img", { name: "Real poster" })).toHaveAttribute("src", item.imageSrc);
    expect(screen.getByText(item.title)).toBeVisible();
  });

  it("respects reduced motion and pauses a preview when the document becomes hidden", async () => {
    preferences.reducedMotion = true;
    const { container, rerender } = render(<FeedVideoCard item={item} autoPlay />);
    const video = container.querySelector("video")!;
    await intersect(video, 1);
    expect(callsFor("play", video)).toBe(0);
    preferences.reducedMotion = false;
    rerender(<FeedVideoCard item={item} autoPlay />);
    expect(paused.get(video)).toBe(false);
    visibility = "hidden";
    fireEvent(document, new Event("visibilitychange"));
    expect(paused.get(video)).toBe(true);
  });
});
