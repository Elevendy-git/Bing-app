import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveHomepageVideos } from "./LiveHomepageVideos";
import { fetchMsnVideos, type MsnVideos } from "../../services/msnVideos";
import { awaitPublicApiReady } from "../../services/publicApiReady";

vi.mock("../../services/msnVideos", () => ({ fetchMsnVideos: vi.fn() }));
vi.mock("../../services/publicApiReady", () => ({ awaitPublicApiReady: vi.fn() }));

const videos: MsnVideos = {
  source: "msn", market: "en-sg", fetchedAt: "2026-12-11T06:00:00Z",
  items: [{ id: "real-video", title: "A real MSN video", publisher: "Real Publisher", publisherLogoSrc: null,
    url: "https://www.msn.com/en-sg/video/real-video/vi-real-video", imageSrc: "https://img-s-msn-com.akamaized.net/real-video.jpg",
    imageAlt: "A real video poster" }],
};

beforeEach(() => {
  vi.stubEnv("VITE_API_BASE_URL", "");
  vi.mocked(fetchMsnVideos).mockReset().mockImplementation(() => new Promise(() => {}));
  vi.mocked(awaitPublicApiReady).mockReset().mockResolvedValue();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("Live homepage videos", () => {
  it("replaces loading artwork with provider titles and posters without a local readiness probe", async () => {
    vi.mocked(fetchMsnVideos).mockResolvedValue(videos);
    render(<LiveHomepageVideos />);
    const card = await screen.findByRole("article", { name: "A real MSN video" });
    expect(card).toHaveTextContent("Real Publisher");
    expect(screen.getByRole("img", { name: "A real video poster" })).toHaveAttribute("src", videos.items[0].imageSrc);
    expect(screen.queryByText("Faith Kipyegon Runs on Belief | Breaking4 | Nike")).not.toBeInTheDocument();
    expect(awaitPublicApiReady).not.toHaveBeenCalled();
  });

  it("shows a recoverable failure without substituting Figma examples", async () => {
    vi.mocked(fetchMsnVideos).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(videos);
    render(<LiveHomepageVideos />);
    expect(await screen.findByText("Videos couldn’t load")).toBeVisible();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.queryByText("Faith Kipyegon Runs on Belief | Breaking4 | Nike")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("article", { name: "A real MSN video" })).toBeVisible();
    expect(fetchMsnVideos).toHaveBeenCalledTimes(2);
  });

  it("aborts an in-flight video request when its feed unmounts", () => {
    const { unmount } = render(<LiveHomepageVideos />);
    const signal = vi.mocked(fetchMsnVideos).mock.calls[0][0];
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it("waits through backend startup before fetching real videos", async () => {
    vi.useFakeTimers();
    vi.stubEnv("VITE_API_BASE_URL", "https://backend.onrender.com");
    let resolve!: () => void;
    vi.mocked(awaitPublicApiReady).mockReturnValue(new Promise<void>(done => { resolve = done; }));
    vi.mocked(fetchMsnVideos).mockResolvedValue(videos);
    render(<LiveHomepageVideos />);
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    expect(fetchMsnVideos).not.toHaveBeenCalled();
    expect(screen.queryByText("Videos couldn’t load")).not.toBeInTheDocument();
    await act(async () => { resolve(); });
    expect(fetchMsnVideos).toHaveBeenCalledOnce();
    expect(screen.getByRole("article", { name: "A real MSN video" })).toBeVisible();
  });
});
