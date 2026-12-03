import { ArrowClockwise24Regular } from "@fluentui/react-icons";
import styles from "./BrowserLoadError.module.css";

export type BrowserLoadErrorKind = "weak-signal" | "offline";

const illustrations = {
  "weak-signal": new URL("../../assets/illustrations/weak-signal.png", import.meta.url).href,
  offline: new URL("./assets/no-connection.png", import.meta.url).href,
};
const copy = {
  "weak-signal": { title: "Let's try a better signal", description: "Sorry about that. Please find a stronger network signal, join Wi-Fi, or check your mobile data settings." },
  offline: { title: "No internet connection", description: "Please check your network coverage, reconnect to Wi-Fi, or make sure mobile data is turned on." },
};

export interface BrowserLoadErrorProps {
  kind?: BrowserLoadErrorKind;
  onRetry?: () => void;
}

/** Shared error presentation; omitting the callback keeps design previews passive. */
export function BrowserLoadError({ kind = "weak-signal", onRetry }: BrowserLoadErrorProps) {
  return <div className={styles.root} role="alert" data-error-kind={kind}>
    <img className={styles.illustration} src={illustrations[kind]} width={128} height={128} alt="" draggable={false} />
    <div className={styles.copy}><h2>{copy[kind].title}</h2><p>{copy[kind].description}</p></div>
    <button type="button" className={styles.refresh} disabled={!onRetry} onClick={onRetry}><ArrowClockwise24Regular aria-hidden="true" /><span>Refresh</span></button>
  </div>;
}
