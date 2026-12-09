import type { CSSProperties } from "react";
import type { IOSAppearance } from "../IOSNative/iosMetrics";
import styles from "./IOSHomeIndicator.module.css";

export interface IOSHomeIndicatorProps {
  appearance?: IOSAppearance;
  placement?: "inline" | "overlay";
  /** Artwork is hidden by default; the bottom safe area is always retained. */
  visible?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** Shared portrait safe area; optional system artwork is hidden in App screens. */
export function IOSHomeIndicator({ appearance = "auto", placement = "inline", visible = false, className, style }: IOSHomeIndicatorProps) {
  return <div className={[styles.root, placement === "overlay" && styles.overlay, className].filter(Boolean).join(" ")}
    data-ios-home-indicator="" data-ios-appearance={appearance === "auto" ? undefined : appearance} aria-hidden="true" style={style}>
    {visible && <span className={styles.bar} />}
  </div>;
}
