import { AppFooter, type AppFooterProps } from "../components/AppFooter";
import { IOSHomeIndicator } from "../components/IOSHomeIndicator";
import { useAppFooterAppearance } from "../components/AppFooter/AppFooterAppearance";
import { iosMotionCss } from "../motion/iosMotion";
import type { CSSProperties } from "react";
import styles from "./ScreenFooter.module.css";

/** Screen-owned bottom safe area, shared by Homepage and Recent. */
export function ScreenFooter({ showHomeIndicator = true, variant, animated, ...props }: AppFooterProps & { showHomeIndicator?: boolean }) {
  const appearance = useAppFooterAppearance();
  const currentVariant = variant ?? appearance;
  const liveMotion = animated ?? Boolean(props.onSelectedTabChange);
  return (
    <div className={styles.root} data-footer-appearance={currentVariant} data-live-motion={liveMotion || undefined}
      style={iosMotionCss as CSSProperties}>
      <AppFooter {...props} variant={currentVariant} animated={liveMotion} className={styles.footer} />
      {showHomeIndicator && <IOSHomeIndicator placement="overlay" />}
    </div>
  );
}
