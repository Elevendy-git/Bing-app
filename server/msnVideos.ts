import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { MSN_VIDEOS_PATH, MSN_VIDEOS_LIMIT, type MsnVideos } from "../src/services/msnVideos";
import { parseMsnVideos } from "./msnVideosData";
import { msnPublicWebKey } from "./msnPublicClient";
import { sendJson } from "./http";

const CACHE_MS = 5 * 60_000;
const MAX_BYTES = 2 * 1024 * 1024;

export function createMsnVideosHandler() {
  let cached: MsnVideos | undefined;
  let pending: Promise<MsnVideos> | undefined;
  const load = async (): Promise<MsnVideos> => {
    const upstream = new URL("https://assets.msn.com/service/MSN/Feed/me");
    upstream.search = new URLSearchParams({ apikey: msnPublicWebKey(), ocid: "watch", cm: "en-sg",
      "$top": String(MSN_VIDEOS_LIMIT), contentType: "video", queryType: "myfeed", query: "watch-shorts", responseSchema: "cardview",
      timeOut: "4000", wrapodata: "false", DisableTypeSerialization: "true" }).toString();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(upstream, { signal: controller.signal, redirect: "error", headers: { Accept: "application/json" } });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/json") || !response.body) throw new Error("Unavailable");
      const reader = response.body.getReader(), decoder = new TextDecoder();
      let body = "", bytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > MAX_BYTES) { await reader.cancel(); throw new Error("Video feed too large"); }
        body += decoder.decode(value, { stream: true });
      }
      body += decoder.decode();
      cached = { source: "msn", market: "en-sg", fetchedAt: new Date().toISOString(), items: parseMsnVideos(JSON.parse(body)) };
      return cached;
    } finally { clearTimeout(timeout); }
  };
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname !== MSN_VIDEOS_PATH) return next();
    if (req.method !== "GET") { res.setHeader("Allow", "GET"); return sendJson(res, 405, { error: "Method not allowed" }); }
    try {
      if (cached && Date.now() - Date.parse(cached.fetchedAt) < CACHE_MS) return sendJson(res, 200, cached);
      // Cache only anonymous published content; a caller's query, cookies and identity are never forwarded.
      pending ??= load().finally(() => { pending = undefined; });
      sendJson(res, 200, await pending);
    } catch { sendJson(res, 502, { error: "MSN videos are unavailable" }); }
  };
}

export function msnVideosPlugin(): Plugin {
  const handler = createMsnVideosHandler();
  return { name: "msn-videos", configureServer(server) { server.middlewares.use(handler); },
    configurePreviewServer(server) { server.middlewares.use(handler); } };
}
