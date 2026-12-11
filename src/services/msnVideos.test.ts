import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchMsnVideos } from "./msnVideos";

const item = { id: "AA2dnoJC", title: "An actual MSN video", url: "https://www.msn.com/en-sg/video/vi-AA2dnoJC",
  imageSrc: "https://th.bing.com/poster.jpg", imageAlt: "Video poster", publisher: "Publisher", publisherLogoSrc: null,
  videoSrc: "https://prod-streaming-video-msn-com.akamaized.net/video.mp4", duration: 48 };
const videos = { source: "msn", market: "en-sg", fetchedAt: "2026-12-11T06:00:00Z", items: [item] };
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("MSN videos client", () => {
  it("requests public video data through the configured backend without account credentials", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://backend.onrender.com");
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => videos })));
    const signal = new AbortController().signal;
    expect(await fetchMsnVideos(signal)).toEqual(videos);
    expect(fetch).toHaveBeenCalledWith("https://backend.onrender.com/api/msn-videos", {
      signal, credentials: "omit", referrerPolicy: "no-referrer", headers: { Accept: "application/json" },
    });
  });

  it.each([
    { ...videos, source: "sample" }, { ...videos, market: "en-us" }, { ...videos, fetchedAt: "invalid" }, { ...videos, items: [] },
    { ...videos, items: Array.from({ length: 13 }, () => item) }, { ...videos, items: [{ ...item, videoSrc: "javascript:alert(1)" }] },
    { ...videos, items: [{ ...item, publisherLogoSrc: undefined }] }, { ...videos, items: [{ ...item, duration: -1 }] },
  ])("rejects malformed or unsafe provider data", async value => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => value })));
    await expect(fetchMsnVideos(new AbortController().signal)).rejects.toThrow("Invalid MSN videos");
  });

  it("preserves HTTP failures instead of returning design fixtures", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 502 })));
    await expect(fetchMsnVideos(new AbortController().signal)).rejects.toThrow("MSN videos are unavailable");
  });
});
