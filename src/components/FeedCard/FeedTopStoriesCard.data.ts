import type { FeedCardItem } from "./FeedCard";

/** Figma 8747:9828 supplies three distinct stories and five passive page markers. */
export const DEFAULT_TOP_STORIES: readonly FeedCardItem[] = [
  {
    imageSrc: new URL("./assets/top-stories/taqueria.png", import.meta.url).href,
    imageAlt: "A chef preparing tacos with salsa at a Los Angeles taqueria",
    publisher: "AP News",
    publisherLogoSrc: new URL("./assets/top-stories/ap-news.svg", import.meta.url).href,
    elapsedTime: "2h",
    title: "This L.A. Taqueria Makes Magic With Smoke and Salsa",
  },
  {
    imageSrc: new URL("./assets/top-stories/fantastic-four.png", import.meta.url).href,
    imageAlt: "A red-lit portrait from The Fantastic Four: First Steps",
    publisher: "NBC",
    publisherLogoSrc: new URL("./assets/top-stories/nbc.svg", import.meta.url).href,
    elapsedTime: "3h",
    title: "‘The Fantastic Four: First Steps’ Breaks a Box Office Curse",
  },
  {
    imageSrc: new URL("./assets/top-stories/luka-doncic.png", import.meta.url).href,
    imageAlt: "Luka Doncic training on a basketball court",
    publisher: "ESPN",
    publisherLogoSrc: new URL("./assets/top-stories/espn.svg", import.meta.url).href,
    elapsedTime: "1d",
    title: "Luka Doncic Has Never Been More Committed to Himself. The Lakers Need That.",
  },
];
