import { Calendar16Regular, Location16Regular } from "@fluentui/react-icons";
import cardStyles from "./FeedCard.module.css";
import styles from "./FeedEventCard.module.css";
import { DEFAULT_FEED_EVENT } from "./FeedEventCard.data";

export interface FeedEventContent {
  imageSrc: string;
  imageAlt: string;
  title: string;
  date: string;
  location: string;
}

export interface FeedEventCardProps extends Partial<FeedEventContent> { className?: string; }

/** The 160 × 276 event card used in Homepage's horizontal event row. */
export function FeedEventCard({
  imageSrc = DEFAULT_FEED_EVENT.imageSrc, imageAlt = DEFAULT_FEED_EVENT.imageAlt,
  title = DEFAULT_FEED_EVENT.title, date = DEFAULT_FEED_EVENT.date, location = DEFAULT_FEED_EVENT.location, className,
}: FeedEventCardProps) {
  return (
    <article className={[cardStyles.root, styles.root, className].filter(Boolean).join(" ")} aria-label={title} data-feed-card="event">
      <img className={styles.image} src={imageSrc} alt={imageAlt} loading="lazy" />
      <div className={styles.body}>
        <h2 className={styles.title}>{title}</h2>
        <div className={styles.details}>
          <p><Calendar16Regular aria-hidden="true" /><span>{date}</span></p>
          <p><Location16Regular aria-hidden="true" /><span>{location}</span></p>
        </div>
      </div>
    </article>
  );
}
