import { useState } from "react";
import { DismissCircle24Filled } from "@fluentui/react-icons";
import styles from "./FeedCustomizeCard.module.css";

const previewBase = new URL("./assets/customize/base.png", import.meta.url).href;
const map = new URL("./assets/customize/map.png", import.meta.url).href;
const parrot = new URL("./assets/customize/parrot.png", import.meta.url).href;
const football = new URL("./assets/customize/football.png", import.meta.url).href;

export interface FeedCustomizeCardProps {
  className?: string;
  onGetStarted?: () => void;
  onDismiss?: () => void;
}

function TopicPreview({ imageSrc, className }: { imageSrc: string; className: string }) {
  return <div className={`${styles.previewPlacement} ${className}`}>
    <div className={styles.previewTile}>
      <img src={previewBase} alt="" draggable={false} />
      <img src={imageSrc} alt="" draggable={false} />
    </div>
  </div>;
}

/** Figma 8321:13730: a compact, dismissible invitation to customize the feed. */
export function FeedCustomizeCard({ className, onGetStarted, onDismiss }: FeedCustomizeCardProps) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return <article className={[styles.root, className].filter(Boolean).join(" ")} aria-label="Customize your feed" data-feed-card="customize">
    <div className={styles.copy}>
      <div className={styles.text}>
        <h2 className={styles.title}>Customize your news feed</h2>
        <p className={styles.caption}>Follow the topics you care about to see more of what you like.</p>
      </div>
      <button className={styles.getStarted} type="button" aria-disabled={onGetStarted ? undefined : true} onClick={onGetStarted}><span>Get started</span></button>
    </div>
    <div className={styles.preview} aria-hidden="true">
      <TopicPreview imageSrc={map} className={styles.map} />
      <TopicPreview imageSrc={parrot} className={styles.parrot} />
      <TopicPreview imageSrc={football} className={styles.football} />
    </div>
    <button className={styles.dismiss} type="button" aria-label="Dismiss feed customization" onClick={() => {
      setDismissed(true);
      onDismiss?.();
    }}><DismissCircle24Filled aria-hidden="true" focusable="false" /></button>
  </article>;
}
