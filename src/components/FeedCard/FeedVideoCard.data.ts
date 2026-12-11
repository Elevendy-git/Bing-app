export interface FeedVideoItem {
  id: string;
  imageSrc: string;
  imageAlt: string;
  title: string;
  publisher: string;
  url?: string;
  publisherLogoSrc?: string | null;
  imagePosition?: string;
  /** A host can supply playable media without changing the Figma poster layout. */
  videoSrc?: string;
}

const title = "Faith Kipyegon Runs on Belief | Breaking4 | Nike";

/** C5 Video Grid 8737:34313; the design repeats its headline on all four posters. */
export const DEFAULT_FEED_VIDEOS: readonly FeedVideoItem[] = [
  {
    id: "faith-kipyegon",
    imageSrc: new URL("./assets/video/faith-kipyegon.png", import.meta.url).href,
    imageAlt: "Faith Kipyegon leaning forward on the running track",
    title, publisher: "YouTube",
  },
  {
    id: "astronaut",
    imageSrc: new URL("./assets/video/astronaut.png", import.meta.url).href,
    imageAlt: "An astronaut in a white spacesuit",
    title, publisher: "YouTube",
  },
  {
    id: "portrait",
    imageSrc: new URL("./assets/video/portrait.png", import.meta.url).href,
    imageAlt: "Close-up portrait in a dark music video",
    title, publisher: "YouTube",
  },
  {
    id: "black-and-white",
    imageSrc: new URL("./assets/video/black-and-white.png", import.meta.url).href,
    imageAlt: "A man in a suit in a black and white film",
    title, publisher: "YouTube",
  },
];
