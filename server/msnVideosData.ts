import { MSN_VIDEOS_LIMIT, type MsnVideoItem } from "../src/services/msnVideos";

type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue | null => value && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : null;
const text = (value: unknown, limit: number) => typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, limit) : "";

function safeUrl(value: unknown, kind: "page" | "image" | "video"): string | null {
  if (typeof value !== "string" || value.length > 4096) return null;
  try {
    const url = new URL(value);
    const hosts = kind === "page" ? ["www.msn.com", "www.msn.cn"] : kind === "video"
      ? ["prod-streaming-video-msn-com.akamaized.net"]
      : ["msn.com", "msn.cn", "bing.com", "img-s-msn-com.akamaized.net", "img-s-msn-cn.akamaized.net"];
    return url.protocol === "https:" && !url.username && !url.password && (!url.port || url.port === "443")
      && hosts.some(host => url.hostname === host || (kind === "image" && url.hostname.endsWith(`.${host}`))) ? url.href : null;
  } catch { return null; }
}

function focalPosition(image: RecordValue | null | undefined): string | undefined {
  const region = record(image?.focalRegion);
  const values = [image?.width, image?.height, region?.x1, region?.x2, region?.y1, region?.y2];
  if (!values.every(value => typeof value === "number" && Number.isFinite(value))) return undefined;
  const [width, height, x1, x2, y1, y2] = values as number[];
  if (width <= 0 || height <= 0) return undefined;
  const percent = (center: number, size: number) => Math.max(0, Math.min(100, center / size * 100)).toFixed(2);
  return `${percent((x1 + x2) / 2, width)}% ${percent((y1 + y2) / 2, height)}%`;
}

/** Map MSN's public watch-shorts cardview feed, retaining actual portrait MP4 sources. */
export function parseMsnVideos(payload: unknown): MsnVideoItem[] {
  const root = record(payload);
  if (!Array.isArray(root?.subCards)) throw new Error("Invalid MSN video feed");
  const items: MsnVideoItem[] = [];
  const seenIds = new Set<string>(), seenUrls = new Set<string>();
  const visit = (value: unknown, depth = 0) => {
    const card = record(value);
    if (!card || depth > 4 || items.length >= MSN_VIDEOS_LIMIT || card.type === "nativead" || card.type === "ad") return;
    if (card.type === "video") {
      const id = text(card.id, 128), title = text(card.title, 500), url = safeUrl(card.url, "page");
      const images = (Array.isArray(card.images) ? card.images : []).map(record);
      const image = images.find(image => safeUrl(image?.url, "image"));
      const imageSrc = safeUrl(image?.url, "image");
      const provider = record(card.provider), publisher = text(provider?.name, 160);
      const files = (Array.isArray(card.externalVideoFiles) ? card.externalVideoFiles : []).map(record).filter((file): file is RecordValue => Boolean(file));
      // MSN also supplies smaller landscape transcodes of these Shorts. Preserve
      // the genuine portrait source rather than stretching one of those renditions.
      const playable = files.filter(file => file.contentType === "video/mp4" && safeUrl(file.url, "video")
        && typeof file.width === "number" && file.width > 0 && typeof file.height === "number" && file.height > file.width)
        .sort((a, b) => {
          const bytes = (file: RecordValue) => typeof file.fileSize === "number" && file.fileSize > 0 ? file.fileSize : Number.MAX_SAFE_INTEGER;
          return bytes(a) - bytes(b) || Number(a.width ?? 0) - Number(b.width ?? 0);
        });
      const videoSrc = safeUrl(playable[0]?.url, "video") ?? undefined;
      const duration = record(card.videoMetadata)?.playTime;
      if (id && title && url && imageSrc && publisher && videoSrc && !seenIds.has(id) && !seenUrls.has(url)) {
        seenIds.add(id); seenUrls.add(url);
        items.push({ id, title, url, imageSrc, imageAlt: text(image?.title, 500) || title,
          imagePosition: focalPosition(image), publisher,
          publisherLogoSrc: safeUrl(record(provider?.lightSquareLogo)?.url, "image") || safeUrl(provider?.logoUrl, "image"),
          videoSrc, duration: typeof duration === "number" && Number.isFinite(duration) && duration > 0 ? duration : undefined });
      }
    }
    if (Array.isArray(card.subCards)) card.subCards.forEach(child => visit(child, depth + 1));
  };
  root.subCards.forEach(card => visit(card));
  if (!items.length) throw new Error("MSN returned no usable portrait videos");
  return items;
}
