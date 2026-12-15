import { FeedCard, FeedCustomizeCard, FeedTopStoriesCard, FeedVideoGroup, type FeedCardItem, type FeedMoreOptionsHandler } from "../../components/FeedCard";
import { HomepageEvents } from "./HomepageEvents";
import styles from "./Homepage.module.css";

const beach = new URL("./assets/feed-beach.png", import.meta.url).href;
const technology = new URL("./assets/feed-technology.png", import.meta.url).href;
const ad = new URL("./assets/feed-ad.png", import.meta.url).href;
const forgiveness = new URL("./assets/feed-forgiveness.png", import.meta.url).href;
const medium = new URL("./assets/medium.svg", import.meta.url).href;
const yahoo = new URL("./assets/yahoo.svg", import.meta.url).href;

const technologyStory: FeedCardItem = {
  imageSrc: technology,
  imageAlt: "Colorful illustration of shoes stepping over a banana peel",
  publisher: "Medium",
  publisherLogoSrc: medium,
  elapsedTime: "31m",
  title: "How Emerging Technologies are Reshaping the Future of Work How Emerging Technologies are Reshaping the Future of Work",
};

// Figma supplies one article and five pagination positions; retain that fixture
// in each position until distinct carousel stories are supplied.
const technologySlides = Array.from({ length: 5 }, () => technologyStory);

export function HomepageFeed({ onMoreOptions }: { onMoreOptions?: FeedMoreOptionsHandler }) {
  return (
    <section className={styles.feed} aria-label="Home feed">
      <FeedCard className={styles.feedCard} mediaAspectRatio={312 / 172} onMoreOptions={onMoreOptions}
        imageSrc={beach} imageAlt="Two blue chairs overlooking the beach"
        publisher="Medium" publisherLogoSrc={medium} elapsedTime="31m"
        title="Why UX Designers Are Shifting Away From Their Careers" />
      <FeedCard className={styles.feedCard} mediaAspectRatio={312 / 172} onMoreOptions={onMoreOptions}
        variant="multi" {...technologyStory} slides={technologySlides} />
      <FeedVideoGroup className={styles.feedVideos} />
      <FeedCard className={styles.feedCard} mediaAspectRatio={312 / 172}
        variant="ad" imageSrc={ad} imageAlt="Colorful collectible characters on a surreal landscape"
        publisher="Reddit" elapsedTime="2h" title="How Emerging Technologies are Reshaping the Future of Work" />
      <HomepageEvents />
      <FeedTopStoriesCard className={styles.feedCard} />
      <FeedCard className={styles.feedCard} mediaAspectRatio={312 / 172}
        imageSrc={forgiveness} imageAlt="Forest landscape accompanying an article about interface design"
        onMoreOptions={onMoreOptions}
        publisher="Yahoo!" publisherLogoSrc={yahoo} elapsedTime="31m"
        title="Designing for forgiveness- How to create 3herror-tolerant interfaces" />
      <FeedCustomizeCard className={styles.feedCard} />
    </section>
  );
}
