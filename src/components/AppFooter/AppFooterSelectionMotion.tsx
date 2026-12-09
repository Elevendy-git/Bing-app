import { createContext, useContext, useLayoutEffect, useRef, type PropsWithChildren } from "react";
import { animate, useMotionValue, useReducedMotion, type MotionValue } from "motion/react";
import type { SelectableFooterDestination } from "./AppFooter";
import { iosMotion } from "../../motion/iosMotion";

const AppFooterSelectionMotionContext = createContext<MotionValue<number> | undefined>(undefined);

/**
 * One lens timeline spans Home and Recent's retained screen layers. A missing
 * destination means another navigation surface owns the screen (e.g. the IAB).
 */
export function AppFooterSelectionMotionProvider({ destination, children }: PropsWithChildren<{
  destination?: SelectableFooterDestination;
}>) {
  const progress = useMotionValue(destination === "collections" ? 1 : 0);
  const previousDestination = useRef<SelectableFooterDestination>();
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    const previous = previousDestination.current;
    previousDestination.current = destination;
    if (destination === undefined) return;
    const target = destination === "collections" ? 1 : 0;
    // Returning from Search, details or IAB should already have its correct
    // resting selection on the first painted frame.
    if (reducedMotion || previous === undefined) {
      progress.jump(target);
      return;
    }
    const animation = animate(progress, target, iosMotion.footerSelection);
    // Stopping preserves the current pose and velocity for a reversed spring.
    return () => animation.stop();
  }, [destination, reducedMotion, progress]);

  return <AppFooterSelectionMotionContext.Provider value={progress}>
    {children}
  </AppFooterSelectionMotionContext.Provider>;
}

/** Standalone Library and Key screens use their own selection timeline. */
export function useAppFooterSelectionMotion() {
  return useContext(AppFooterSelectionMotionContext);
}
