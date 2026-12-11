// @vitest-environment node
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMsnVideosHandler } from "./msnVideos";
import { parseMsnVideos } from "./msnVideosData";

const video = (id = "AA2dnoJC") => ({ id, type: "video", title: `Video ${id}`,
  url: `https://www.msn.com/en-sg/news/other/video/vi-${id}`,
  provider: { name: "Video publisher", lightSquareLogo: { url: "https://img-s-msn-com.akamaized.net/logo.png" } },
  images: [{ url: "https://th.bing.com/poster.jpg", title: "Video poster", width: 400, height: 800,
    focalRegion: { x1: 100, x2: 300, y1: 100, y2: 300 } }],
  videoMetadata: { playTime: 48 },
  externalVideoFiles: [
    { url: "https://prod-streaming-video-msn-com.akamaized.net/source.mp4", contentType: "video/mp4", width: 1080, height: 1920, fileSize: 17_000_000 },
    { url: "https://prod-streaming-video-msn-com.akamaized.net/small.mp4", contentType: "video/mp4", width: 640, height: 360, fileSize: 1_000_000 },
  ],
});
const payload = (...subCards: unknown[]) => ({ subCards, nextPageUrl: "https://assets.msn.com/private-upstream-cursor", feed: { user: "not-client-data" } });
const upstream = (body: unknown) => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
let server: Server;
let origin: string;

beforeEach(async () => {
  vi.stubGlobal("fetch", vi.fn(async () => upstream(payload(video()))));
  const handler = createMsnVideosHandler();
  server = createServer((req, res) => { void handler(req, res, () => { res.writeHead(404); res.end("{}"); }); });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(async () => {
  server.closeAllConnections();
  await new Promise<void>(resolve => server.close(() => resolve()));
  vi.unstubAllGlobals(); vi.restoreAllMocks();
});

function call(path = "/api/msn-videos", method = "GET") {
  return new Promise<{ status: number; body: Record<string, unknown> }>((resolve, reject) => {
    const req = request(origin + path, { method, headers: { Cookie: "account=private", Authorization: "Bearer private" } }, res => {
      let body = "";
      res.setEncoding("utf8"); res.on("data", chunk => { body += chunk; });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body: JSON.parse(body) }));
    });
    req.on("error", reject); req.end();
  });
}

describe("MSN public Shorts adapter", () => {
  it("maps the cardview response and preserves the portrait source instead of a smaller landscape transcode", () => {
    const items = parseMsnVideos(payload({ type: "container", subCards: [video(), video()] },
      { type: "nativead", subCards: [video("advertisement")] }, { ...video("article"), type: "article" }));
    expect(items).toEqual([{ id: "AA2dnoJC", title: "Video AA2dnoJC", url: "https://www.msn.com/en-sg/news/other/video/vi-AA2dnoJC",
      imageSrc: "https://th.bing.com/poster.jpg", imageAlt: "Video poster", imagePosition: "50.00% 25.00%",
      publisher: "Video publisher", publisherLogoSrc: "https://img-s-msn-com.akamaized.net/logo.png",
      videoSrc: "https://prod-streaming-video-msn-com.akamaized.net/source.mp4", duration: 48 }]);
  });

  it("omits incomplete, unsafe and landscape-only records, retains missing logos as null and caps public items", () => {
    const items = parseMsnVideos(payload(
      { ...video("unsafe"), url: "https://www.msn.com.evil.test/video" },
      { ...video("poster"), images: [{ url: "https://localhost/private" }] },
      { ...video("media"), externalVideoFiles: [{ contentType: "video/mp4", url: "https://localhost/private.mp4", width: 360, height: 640 }] },
      { ...video("landscape"), externalVideoFiles: video().externalVideoFiles.slice(1) },
      { ...video("publisher"), provider: null },
      { ...video("no-logo"), provider: { name: "Publisher without a logo" } },
      ...Array.from({ length: 20 }, (_, i) => video(`record-${i}`))));
    expect(items).toHaveLength(12);
    expect(items[0]).toMatchObject({ id: "no-logo", publisherLogoSrc: null });
    expect(items.some(item => ["unsafe", "poster", "media", "landscape", "publisher"].includes(item.id))).toBe(false);
    expect(() => parseMsnVideos({ sections: [] })).toThrow();
    expect(() => parseMsnVideos(payload())).toThrow();
  });

  it("uses the fixed anonymous Shorts channel, shares in-flight/cached responses and exposes no upstream metadata", async () => {
    const [first, concurrent] = await Promise.all([call("/api/msn-videos?url=https://evil.test&User=private"), call()]);
    expect(first).toMatchObject({ status: 200, body: { source: "msn", market: "en-sg", items: [{ id: "AA2dnoJC" }] } });
    expect(concurrent.body).toEqual(first.body);
    expect((await call()).body).toEqual(first.body);
    expect(fetch).toHaveBeenCalledOnce();
    const [target, options] = vi.mocked(fetch).mock.calls[0];
    const url = new URL(String(target));
    expect(url.origin + url.pathname).toBe("https://assets.msn.com/service/MSN/Feed/me");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ ocid: "watch", cm: "en-sg", contentType: "video", query: "watch-shorts", "$top": "12", responseSchema: "cardview" });
    expect(url.searchParams.has("User")).toBe(false);
    expect(options).toMatchObject({ redirect: "error", headers: { Accept: "application/json" } });
    expect(JSON.stringify(first.body)).not.toMatch(/apikey|not-client-data|private-upstream-cursor/);
  });

  it("refreshes the shared snapshot after five minutes", async () => {
    const first = await call();
    vi.spyOn(Date, "now").mockReturnValue(Date.parse(String(first.body.fetchedAt)) + 300_001);
    await call();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each(["network", "http", "type", "empty", "oversize"])("reports a real %s failure and permits retry", async failure => {
    if (failure === "network") vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));
    if (failure === "http") vi.mocked(fetch).mockResolvedValueOnce(new Response("unavailable", { status: 503 }));
    if (failure === "type") vi.mocked(fetch).mockResolvedValueOnce(new Response("{}", { headers: { "Content-Type": "text/html" } }));
    if (failure === "empty") vi.mocked(fetch).mockResolvedValueOnce(upstream(payload()));
    if (failure === "oversize") vi.mocked(fetch).mockResolvedValueOnce(upstream("x".repeat(2 * 1024 * 1024)));
    expect(await call()).toMatchObject({ status: 502, body: { error: "MSN videos are unavailable" } });
    expect((await call()).status).toBe(200);
  });

  it("ignores unrelated routes and rejects non-GET requests before upstream work", async () => {
    expect((await call("/api/msn-videos/other")).status).toBe(404);
    expect((await call("/api/msn-videos", "POST")).status).toBe(405);
    expect(fetch).not.toHaveBeenCalled();
  });
});
