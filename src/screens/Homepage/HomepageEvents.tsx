import { useId } from "react";
import { FeedEventCard } from "../../components/FeedCard";
import { FEED_EVENT_ITEMS } from "../../components/FeedCard/FeedEventCard.data";
import styles from "./Homepage.module.css";

/** One feed placement containing the supplied horizontally scrollable event cards. */
export function HomepageEvents() {
  const headingId = useId();
  return <section className={styles.eventsGroup} aria-labelledby={headingId}>
    <h2 className={styles.eventsHeading} id={headingId}>Events near you</h2>
    <div className={styles.events} role="group" aria-label="Nearby events" tabIndex={0}>
      {FEED_EVENT_ITEMS.map(event => <FeedEventCard key={`${event.title}-${event.date}-${event.location}`} {...event} />)}
    </div>
  </section>;
}
