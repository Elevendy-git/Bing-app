import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Speaker216Regular } from "@fluentui/react-icons";
import { useReducedMotion } from "motion/react";
import { iosFeedVideo } from "../../motion/iosMotion";
import { DEFAULT_FEED_VIDEOS, type FeedVideoItem } from "./FeedVideoCard.data";
import { useFeedVideoEdgeBounce } from "./useFeedVideoEdgeBounce";
import styles from "./FeedVideoCard.module.css";

const youtubeMark = new URL("./assets/video/youtube.svg", import.meta.url).href;
export type { FeedVideoItem } from "./FeedVideoCard.data";

export interface FeedVideoCardProps {
  item?: FeedVideoItem;
  className?: string;
  imageLoading?: "eager" | "lazy";
  active?: boolean;
  /** The group elects one leading card; visibility still controls actual playback. */
  autoPlay?: boolean;
}

/** C5 immersive video card 8737:34014, 160 × 224. */
export function FeedVideoCard({ item = DEFAULT_FEED_VIDEOS[0], className, imageLoading = "lazy", active = true, autoPlay = false }: FeedVideoCardProps) {
  const [muted, setMuted] = useState(true);
  const [playFailed, setPlayFailed] = useState(false);
  const [visible, setVisible] = useState(typeof IntersectionObserver === "undefined");
  const [documentVisible, setDocumentVisible] = useState(() => document.visibilityState !== "hidden");
  const reducedMotion = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const playable = Boolean(item.videoSrc && !playFailed);
  const shouldPlay = playable && autoPlay && active && visible && documentVisible && !reducedMotion;
  const logo = item.publisherLogoSrc === undefined && item.publisher === "YouTube" ? youtubeMark : item.publisherLogoSrc;

  useEffect(() => {
    const update = () => setDocumentVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      const entry = entries.find(entry => entry.target === video);
      if (entry) setVisible(entry.isIntersecting && entry.intersectionRatio >= iosFeedVideo.visibilityThreshold);
    }, { threshold: [0, iosFeedVideo.visibilityThreshold, 1] });
    observer.observe(video);
    return () => observer.disconnect();
  }, [playable]);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!shouldPlay) {
      if (!video.paused) video.pause();
      setMuted(true);
      return;
    }
    // Muted inline playback can still be declined by browser/device policy.
    // Keep its poster and retry on the next visibility/eligibility change.
    video.muted = true;
    setMuted(true);
    void video.play()?.catch(() => {});
    return () => { if (!video.paused) video.pause(); };
  }, [shouldPlay, item.videoSrc]);

  return (
    <article className={[styles.card, className].filter(Boolean).join(" ")} aria-label={item.title} data-feed-card="video" data-video-id={item.id}>
      <div className={styles.surface}>
        {playable ? <video ref={videoRef} className={styles.image} poster={item.imageSrc} src={item.videoSrc}
          style={item.imagePosition ? { objectPosition: item.imagePosition } : undefined}
          muted={muted} autoPlay={shouldPlay} loop playsInline controls={false} disablePictureInPicture
          disableRemotePlayback tabIndex={-1} preload={shouldPlay ? "auto" : "none"} aria-label={item.title}
          onPlay={event => {
            event.currentTarget.closest('[role="group"]')?.querySelectorAll("video").forEach(video => {
              if (video !== event.currentTarget && !video.paused) video.pause();
            });
          }} onError={() => setPlayFailed(true)} />
          : <img className={styles.image} src={item.imageSrc} alt={item.imageAlt} loading={imageLoading} decoding="async" draggable={false}
            style={item.imagePosition ? { objectPosition: item.imagePosition } : undefined} />}
        <span className={styles.blur} aria-hidden="true" />
        <span className={styles.shade} aria-hidden="true" />
        <span className={styles.body}>
          <span className={styles.attribution}>
            <span className={styles.publisherMark} aria-hidden="true">{logo ? <img className={logo === youtubeMark ? undefined : styles.dynamicLogo} src={logo} alt="" /> : item.publisher.slice(0, 1)}</span>
            <span className={styles.publisher}>{item.publisher}</span>
          </span>
          <span className={styles.title}>{item.title}</span>
        </span>
      </div>
      {playable ? <button className={styles.audioButton} type="button" aria-label={muted ? "Unmute video" : "Mute video"}
        aria-pressed={!muted} onClick={() => setMuted(value => !value)}>
        <span className={styles.audioIcon} aria-hidden="true">{muted ? <span className={styles.mutedGlyph} /> : <Speaker216Regular />}</span>
      </button> : <span className={styles.audioButton} aria-label="Video preview is muted">
        <span className={styles.audioIcon} aria-hidden="true"><span className={styles.mutedGlyph} /></span>
      </span>}
    </article>
  );
}

export interface FeedVideoGroupProps {
  items?: readonly FeedVideoItem[];
  title?: string;
  className?: string;
  active?: boolean;
  loading?: boolean;
  emptyContent?: ReactNode;
}

export function FeedVideoGroup({ items = DEFAULT_FEED_VIDEOS, title = "Shorts", className, active = true, loading = false, emptyContent }: FeedVideoGroupProps) {
  const headingId = useId();
  const rowRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [leadingId, setLeadingId] = useState(items[0]?.id);
  const leadingRef = useRef(leadingId);
  const layoutRef = useRef<{ width: number; cards: { id: string; left: number; width: number }[] }>({ width: 0, cards: [] });
  const selectedId = items.some(item => item.id === leadingId) ? leadingId : items[0]?.id;
  const updateLeadingCard = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const layout = layoutRef.current;
    const offset = row.scrollLeft - (Number(row.dataset.videoEdgePull) || 0);
    let best: typeof layout.cards[number] | undefined;
    let bestRatio = 0;
    for (const card of layout.cards) {
      const visibleWidth = Math.max(0, Math.min(card.left + card.width, offset + layout.width) - Math.max(card.left, offset));
      const ratio = card.width > 0 ? visibleWidth / card.width : 0;
      if (ratio > bestRatio) { best = card; bestRatio = ratio; }
      if (ratio >= iosFeedVideo.visibilityThreshold) { best = card; break; }
    }
    const id = best?.id;
    if (id && id !== leadingRef.current) { leadingRef.current = id; setLeadingId(id); }
  }, []);
  useFeedVideoEdgeBounce(rowRef, trackRef, updateLeadingCard, active && !loading && items.length > 1);
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const measure = () => {
      const viewport = row.getBoundingClientRect();
      const scale = row.clientWidth ? viewport.width / row.clientWidth || 1 : 1;
      layoutRef.current = {
        width: viewport.width / scale,
        cards: [...row.querySelectorAll<HTMLElement>('[data-feed-card="video"]')].map(card => {
          const rect = card.getBoundingClientRect();
          return { id: card.dataset.videoId!, left: row.scrollLeft + (rect.left - viewport.left) / scale - (Number(row.dataset.videoEdgePull) || 0), width: rect.width / scale };
        }),
      };
      updateLeadingCard();
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [items, loading, updateLeadingCard]);
  return (
    <section className={[styles.group, className].filter(Boolean).join(" ")} aria-labelledby={headingId} aria-busy={loading || undefined}>
      <h2 className={styles.heading} id={headingId}>{title}</h2>
      <div ref={rowRef} className={styles.cards} tabIndex={0} role="group" aria-label={`${title} videos`}
        onScroll={updateLeadingCard}>
        <div ref={trackRef} className={styles.track}>
        {loading ? Array.from({length: 4}, (_, index) => <div key={index} className={`${styles.card} ${styles.loadingCard}`} aria-label="Loading video" />)
          : items.length ? items.map((item, index) => <FeedVideoCard key={item.id} item={item} active={active}
            autoPlay={item.id === selectedId} imageLoading={index < 2 ? "eager" : "lazy"} />)
            : emptyContent}
        </div>
      </div>
    </section>
  );
}
