import type { KeyboardEvent } from "react";
import { motion } from "motion/react";
import { useFeedCarousel } from "./useFeedCarousel";
import type { FeedArticleOpenHandler, FeedCardItem } from "./FeedCard";
import { DEFAULT_TOP_STORIES } from "./FeedTopStoriesCard.data";
import cardStyles from "./FeedCard.module.css";
import styles from "./FeedTopStoriesCard.module.css";

const STORIES_PER_PAGE = 3;
const MAX_PAGES = 5;
const defaultLogos = new Set(DEFAULT_TOP_STORIES.map(item => item.publisherLogoSrc));
export interface FeedTopStoriesCardProps {
  items?: readonly FeedCardItem[];
  onOpenArticle?: FeedArticleOpenHandler;
  className?: string;
}

function articleAction(item: FeedCardItem, onOpenArticle?: FeedArticleOpenHandler) {
  if (!item.url || !onOpenArticle) return undefined;
  try {
    const url = new URL(item.url);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return undefined;
    return () => onOpenArticle({ url: item.url!, title: item.title });
  } catch { return undefined; }
}

function Story({ item, onOpenArticle }: { item: FeedCardItem; onOpenArticle?: FeedArticleOpenHandler }) {
  const open = articleAction(item, onOpenArticle);
  const Media = open ? "button" : "div";
  return <article className={styles.story} aria-label={item.title}>
    <div className={styles.storyBody}>
      <div className={styles.attribution}>
        <span className={styles.publisherBadge}>
          {item.publisherLogoSrc ? <span className={styles.publisherLogoSlot} aria-hidden="true">
            <img className={defaultLogos.has(item.publisherLogoSrc) ? undefined : styles.dynamicLogo} src={item.publisherLogoSrc} alt="" />
          </span> : null}
          <span className={styles.publisher}>{item.publisher}</span>
        </span>
        {item.elapsedTime ? <><span className={styles.separator} aria-hidden="true">·</span><span className={styles.elapsed}>{item.elapsedTime}</span></> : null}
      </div>
      <h3 className={styles.title}>
        {open ? <button className={`${styles.headline} ${styles.articleAction}`} type="button" onClick={open} data-feed-open>{item.title}</button>
          : <span className={styles.headline}>{item.title}</span>}
      </h3>
    </div>
    <Media className={`${styles.thumbnail} ${open ? styles.articleAction : ""}`} {...(open ? { type: "button" as const, onClick: open, "aria-label": `Open article image: ${item.title}`, "data-feed-open": true } : {})}>
      <img src={item.imageSrc} alt={item.imageAlt} loading="lazy" decoding="async" draggable={false}
        style={item.imagePosition ? { objectPosition: item.imagePosition } : undefined} />
    </Media>
  </article>;
}

/** Three-story pages from Figma 8747:9828; live pages contain only the supplied articles. */
export function FeedTopStoriesCard({ items, onOpenArticle, className }: FeedTopStoriesCardProps) {
  const specimen = items === undefined;
  const stories = (items ?? DEFAULT_TOP_STORIES).slice(0, STORIES_PER_PAGE * MAX_PAGES);
  const pageCount = Math.ceil(stories.length / STORIES_PER_PAGE);
  const interactivePages = !specimen && pageCount > 1;
  const { activeIndex: activePage, isDragging, viewportRef, x, moveTo: selectPage, pointerHandlers } = useFeedCarousel({
    count: pageCount, initialWidth: 313, enabled: interactivePages,
  });
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
      || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    selectPage(event.key === "Home" ? 0 : event.key === "End" ? pageCount - 1 : activePage + (event.key === "ArrowRight" ? 1 : -1));
  };
  if (!pageCount) return null;

  const markerCount = specimen ? MAX_PAGES : pageCount;
  return <article className={[cardStyles.root, styles.root, className].filter(Boolean).join(" ")} aria-label="Top stories" data-feed-card="top-stories">
    <div className={styles.body}>
      <h2 className={styles.heading}>Top stories</h2>
      <div className={[styles.viewport, interactivePages && styles.draggable, isDragging && styles.dragging].filter(Boolean).join(" ")} ref={viewportRef} role="group" aria-roledescription="carousel" aria-label="Top stories pages"
        tabIndex={interactivePages ? 0 : undefined} onKeyDown={onKeyDown} {...pointerHandlers}>
        <motion.div className={styles.track} style={{ x }}>
        {Array.from({ length: pageCount }, (_, index) => <div className={styles.page} key={index} role="group"
          aria-roledescription="slide" aria-label={`Top stories page ${index + 1} of ${pageCount}`} aria-hidden={index !== activePage || undefined}
          {...(index !== activePage ? { inert: "" } : {})}>
          {stories.slice(index * STORIES_PER_PAGE, (index + 1) * STORIES_PER_PAGE).map((item, storyIndex) => <Story key={`${item.url ?? item.title}-${storyIndex}`} item={item} onOpenArticle={onOpenArticle} />)}
        </div>)}
        </motion.div>
      </div>
      <div className={styles.pagination} aria-label={interactivePages ? "Top stories pagination" : undefined} aria-hidden={interactivePages ? undefined : true}>
        {Array.from({ length: markerCount }, (_, index) => {
          const stepClass = `${styles.pageStep} ${index === activePage ? styles.activeStep : ""}`;
          return interactivePages ? <button className={stepClass} key={index} type="button" aria-label={`Go to Top stories page ${index + 1}`}
            aria-current={index === activePage ? "true" : undefined} onClick={() => selectPage(index)}><span className={styles.marker} /></button>
            : <span className={stepClass} key={index} data-top-stories-page-marker><span className={styles.marker} /></span>;
        })}
      </div>
    </div>
  </article>;
}
