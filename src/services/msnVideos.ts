import { publicApiUrl } from "./apiUrl";

export const MSN_VIDEOS_PATH = "/api/msn-videos";
export const MSN_VIDEOS_LIMIT = 12;

export interface MsnVideoItem {
  id: string;
  title: string;
  url: string;
  imageSrc: string;
  imageAlt: string;
  imagePosition?: string;
  publisher: string;
  publisherLogoSrc: string | null;
  videoSrc?: string;
  /** Published video duration in seconds. */
  duration?: number;
}

export interface MsnVideos {
  source: "msn";
  market: "en-sg";
  fetchedAt: string;
  items: MsnVideoItem[];
}

function httpsUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 4096) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && (!url.port || url.port === "443");
  } catch { return false; }
}

function videoItem(value: unknown): value is MsnVideoItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return ["id", "title", "publisher"].every(key => typeof item[key] === "string" && Boolean(item[key]))
    && typeof item.imageAlt === "string" && httpsUrl(item.url) && httpsUrl(item.imageSrc)
    && (item.publisherLogoSrc === null || httpsUrl(item.publisherLogoSrc))
    && (item.videoSrc === undefined || httpsUrl(item.videoSrc))
    && (item.imagePosition === undefined || (typeof item.imagePosition === "string" && item.imagePosition.length <= 64))
    && (item.duration === undefined || (typeof item.duration === "number" && Number.isFinite(item.duration) && item.duration > 0));
}

export async function fetchMsnVideos(signal: AbortSignal): Promise<MsnVideos> {
  const response = await fetch(publicApiUrl(MSN_VIDEOS_PATH), {
    signal, credentials: "omit", referrerPolicy: "no-referrer", headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("MSN videos are unavailable");
  const data: unknown = await response.json();
  if (!data || typeof data !== "object" || !("source" in data) || data.source !== "msn"
    || !("market" in data) || data.market !== "en-sg" || !("fetchedAt" in data)
    || typeof data.fetchedAt !== "string" || !Number.isFinite(Date.parse(data.fetchedAt))
    || !("items" in data) || !Array.isArray(data.items) || !data.items.length || data.items.length > MSN_VIDEOS_LIMIT
    || !data.items.every(videoItem)) throw new Error("Invalid MSN videos");
  return data as MsnVideos;
}
