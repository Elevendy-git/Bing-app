import type { CSSProperties } from "react";
import type { AppFooterAppearance } from "./AppFooterAppearance";
import { IOS_METRICS } from "../IOSNative/iosMetrics";

// Figma C5: 16px top + 54px actions + (safe area − 9px) bottom.
const HEIGHT_ABOVE_SAFE_AREA = { standard: 52, glass: 61 } as const;

export function appFooterHeight(appearance: AppFooterAppearance) {
  return HEIGHT_ABOVE_SAFE_AREA[appearance] + IOS_METRICS.bottomSafeArea;
}

export function appFooterLayout(appearance: AppFooterAppearance): CSSProperties {
  return { "--gnrc-screen-footer-height": `calc(${HEIGHT_ABOVE_SAFE_AREA[appearance]}px + var(--gnrc-ios-safe-bottom))` } as CSSProperties;
}
