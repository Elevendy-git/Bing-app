import { useEffect, useRef, type RefObject } from "react";
import { animate, useReducedMotion } from "motion/react";
import { iosFeedVideoEdge, iosMotion } from "../../motion/iosMotion";

/** Native free scrolling, with a leading-edge rubber band for wheel/trackpad input. */
export function useFeedVideoEdgeBounce(
  rowRef: RefObject<HTMLDivElement>,
  trackRef: RefObject<HTMLDivElement>,
  onPositionChange: () => void,
  enabled = true,
) {
  const reducedMotion = useReducedMotion();
  const callback = useRef(onPositionChange);
  callback.current = onPositionChange;

  useEffect(() => {
    const row = rowRef.current, track = trackRef.current;
    if (!row || !track || !enabled || reducedMotion) return;
    let pull = 0;
    let animation: { stop: () => void } | undefined;
    let idle: ReturnType<typeof setTimeout> | undefined;
    let generation = 0;

    const stop = () => {
      generation++;
      clearTimeout(idle);
      animation?.stop();
      animation = undefined;
    };
    const write = (value: number) => {
      pull = Math.max(0, value);
      track.style.transform = pull ? `translate3d(${pull}px, 0, 0)` : "";
      if (pull) row.dataset.videoEdgePull = String(pull);
      else delete row.dataset.videoEdgePull;
      callback.current();
    };
    const release = () => {
      stop();
      if (pull < iosMotion.videoEdgeReturn.restDelta) { write(0); return; }
      const token = generation;
      let completed = false;
      const controls = animate(pull, 0, {
        ...iosMotion.videoEdgeReturn,
        onUpdate: value => { if (token === generation) write(value); },
        onComplete: () => {
          if (token !== generation) return;
          completed = true;
          animation = undefined;
          write(0);
        },
      });
      if (!completed) animation = controls;
    };
    const scheduleRelease = () => {
      clearTimeout(idle);
      idle = setTimeout(release, iosFeedVideoEdge.wheelIdleMs);
    };
    const rubber = (distance: number) => {
      const scaled = distance * iosFeedVideoEdge.resistance;
      return iosFeedVideoEdge.maxPull * scaled / (iosFeedVideoEdge.maxPull + scaled);
    };
    const rawPull = () => {
      const distance = Math.min(pull, iosFeedVideoEdge.maxPull - 0.001);
      return iosFeedVideoEdge.maxPull * distance
        / (iosFeedVideoEdge.resistance * (iosFeedVideoEdge.maxPull - distance));
    };
    const onWheel = (event: WheelEvent) => {
      if (event.defaultPrevented || !event.cancelable || event.ctrlKey
        || (!event.shiftKey && Math.abs(event.deltaX) <= Math.abs(event.deltaY))) return;
      // Safari may already be displaying its own native rubber band. Let it own it.
      if (row.scrollLeft < 0) return;
      const unit = event.deltaMode === 1 ? iosFeedVideoEdge.wheelLinePixels
        : event.deltaMode === 2 ? row.clientWidth : 1;
      const delta = (event.shiftKey && Math.abs(event.deltaY) > Math.abs(event.deltaX)
        ? event.deltaY : event.deltaX) * unit;
      const next = row.scrollLeft + delta;
      if (!pull && next >= 0) return;

      // Consume only the part that would cross the start. All middle scrolling
      // remains native, and no card-aligned scroll target is ever selected.
      event.preventDefault();
      event.stopPropagation();
      stop();
      if (pull && delta > 0) {
        const remaining = delta - pull;
        if (remaining >= 0) {
          write(0);
          row.scrollLeft += remaining;
          callback.current();
          return;
        }
        write(-remaining);
      } else {
        const raw = pull ? rawPull() - delta : -next;
        row.scrollLeft = 0;
        write(rubber(raw));
      }
      scheduleRelease();
    };
    const onScroll = () => {
      // Touch/keyboard/native momentum keep ownership of native scrolling.
      // In particular, never stack this fallback on a native negative offset.
      if (pull && row.scrollLeft !== 0) { stop(); write(0); }
    };
    row.addEventListener("wheel", onWheel, { passive: false });
    row.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      row.removeEventListener("wheel", onWheel);
      row.removeEventListener("scroll", onScroll);
      stop();
      track.style.transform = "";
      delete row.dataset.videoEdgePull;
    };
  }, [enabled, reducedMotion, rowRef, trackRef]);
}
