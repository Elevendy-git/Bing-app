import { FeedEventCard } from "../../components/FeedCard";
import { FEED_EVENT_ITEMS } from "../../components/FeedCard/FeedEventCard.data";
import styles from "./Homepage.module.css";

/** One feed placement containing the supplied horizontally scrollable event cards. */
export function HomepageEvents() {
  return <section className={styles.events} aria-label="Upcoming events" tabIndex={0}>
    {FEED_EVENT_ITEMS.map(event => <FeedEventCard key={`${event.title}-${event.date}-${event.location}`} {...event} />)}
  </section>;
}
