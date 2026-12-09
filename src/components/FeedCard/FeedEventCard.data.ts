import type { FeedEventContent } from "./FeedEventCard";

const style = new URL("./assets/event-style.png", import.meta.url).href;
const design = new URL("./assets/event-design.png", import.meta.url).href;
const innovation = new URL("./assets/event-innovation.png", import.meta.url).href;
const concert = new URL("./assets/event-concert.png", import.meta.url).href;

/** Standalone component specimen, Figma C3 3037:55754. */
export const DEFAULT_FEED_EVENT: FeedEventContent = {
  imageSrc: concert, imageAlt: "Audience at a concert under purple stage lights",
  title: "Herman Miller: A Way of Living", date: "Feb 14, 2:00 PM", location: "Cafe Apolo",
};

/** Supplied horizontal arrangement, Figma C3 3055:2123. */
export const FEED_EVENT_ITEMS: readonly FeedEventContent[] = [
  { imageSrc: style, imageAlt: "Creative Voyage event poster", title: "Celebrating Style: The Creative Voyage", date: "May 25, 7:00 PM", location: "Apollo Theater" },
  { imageSrc: design, imageAlt: "Flowers and creative materials on a worktable", title: "Crafting the Future: The Design Journey", date: "Sept 19, 9:00 PM", location: "Central Library" },
  { imageSrc: innovation, imageAlt: "Bright exhibition gallery", title: "Innovative Living: A Design Revolution", date: "Oct 03, 7:30 PM", location: "Innovation Center" },
  { ...DEFAULT_FEED_EVENT, date: "Aug 01, 6:00 PM", location: "Metro Arena" },
  { imageSrc: design, imageAlt: "Flowers and creative materials on a worktable", title: "Crafting the Future: The Design Journey", date: "June 12, 8:30 PM", location: "Riverfront Park" },
];
