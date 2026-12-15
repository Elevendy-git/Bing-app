import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type MouseEvent, type DragEvent } from "react";
import { animate, useMotionValue, useReducedMotion } from "motion/react";
import { iosFeedGesture, iosMotion } from "../../motion/iosMotion";

interface FeedCarouselOptions {
  count: number;
  activeIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  initialWidth?: number;
  enabled?: boolean;
}

type Gesture = {
  pointerId: number;
  pointer: number;
  pointerY: number;
  position: number;
  scale: number;
  index: number;
  axis: "pending" | "horizontal" | "vertical";
};

/** Shared by the news and Top stories carousels so their spacing and motion agree. */
export function useFeedCarousel({ count, activeIndex: controlledIndex, onActiveIndexChange, initialWidth = 318, enabled = true }: FeedCarouselOptions) {
  const [internalIndex, setInternalIndex] = useState(0);
  const bound = useCallback((index: number) => Math.max(0, Math.min(count - 1, index)), [count]);
  const activeIndex = bound(controlledIndex ?? internalIndex);
  const [isDragging, setIsDragging] = useState(false);
  const [width, setWidth] = useState(initialWidth);
  const x = useMotionValue(-activeIndex * (initialWidth + iosFeedGesture.pageGap));
  const reducedMotion = useReducedMotion();
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<Gesture | null>(null);
  const dragOffsetRef = useRef(0);
  const suppressClick = useRef(false);
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const wheel = useRef({ time: -Infinity, total: 0, axis: "pending", advanced: false });

  const releasePointer = useCallback(() => {
    const drag = dragStartRef.current;
    dragStartRef.current = null;
    const viewport = viewportRef.current;
    if (drag && viewport?.hasPointerCapture?.(drag.pointerId)) viewport.releasePointerCapture(drag.pointerId);
    return drag;
  }, []);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const measure = () => {
      if (!viewport.clientWidth) return;
      releasePointer();
      setIsDragging(false);
      setWidth(viewport.clientWidth);
      // Initial state, resize and data shrink are layout, not navigation.
      x.jump(-activeIndexRef.current * (viewport.clientWidth + iosFeedGesture.pageGap));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [count, releasePointer, x]);

  useEffect(() => {
    if (isDragging) return;
    const currentWidth = viewportRef.current?.clientWidth || width;
    const target = -activeIndex * (currentWidth + iosFeedGesture.pageGap);
    if (x.get() === target) return;
    if (reducedMotion) { x.jump(target); return; }
    const animation = animate(x, target, iosMotion.carousel);
    return () => animation.stop();
  }, [activeIndex, isDragging, width, x, reducedMotion]);

  const moveTo = useCallback((index: number, input: "explicit" | "gesture" | "wheel" = "explicit") => {
    const next = bound(index);
    if (input === "explicit") {
      wheel.current.total = 0;
      wheel.current.advanced = true;
    }
    releasePointer();
    setIsDragging(false);
    if (controlledIndex === undefined) setInternalIndex(next);
    onActiveIndexChange?.(next);
    dragOffsetRef.current = 0;
  }, [bound, controlledIndex, onActiveIndexChange, releasePointer]);

  const finishDrag = useCallback((cancelled = false) => {
    const drag = releasePointer();
    if (!drag) return;
    if (cancelled) suppressClick.current = true;
    const currentWidth = viewportRef.current?.clientWidth || width;
    const threshold = Math.min(iosFeedGesture.pageThresholdMax, currentWidth * iosFeedGesture.pageThresholdRatio);
    let next = drag.index;
    if (!cancelled && Math.abs(dragOffsetRef.current) >= threshold) next += dragOffsetRef.current < 0 ? 1 : -1;
    setIsDragging(false);
    dragOffsetRef.current = 0;
    // Taps and vertical pans resume an interrupted target without changing it.
    if (drag.axis === "horizontal") moveTo(next, "gesture");
  }, [moveTo, releasePointer, width]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current) return;
    suppressClick.current = false;
    if (!enabled || count < 2) return;
    if (event.pointerType === "mouse" && (event.button !== 0 || event.isPrimary === false)) return;
    if ((event.target as Element).closest?.("button:not([data-feed-open])")) return;
    wheel.current = { time: -Infinity, total: 0, axis: "pending", advanced: false };
    const viewport = event.currentTarget;
    const currentWidth = viewport.clientWidth || width;
    const scale = viewport.clientWidth ? viewport.getBoundingClientRect().width / viewport.clientWidth || 1 : 1;
    x.stop();
    const position = x.get();
    dragStartRef.current = {
      pointerId: event.pointerId, pointer: event.clientX, pointerY: event.clientY,
      position, scale, index: bound(Math.round(-position / (currentWidth + iosFeedGesture.pageGap))), axis: "pending",
    };
    dragOffsetRef.current = 0;
    setIsDragging(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const offset = (event.clientX - drag.pointer) / drag.scale;
    const verticalOffset = (event.clientY - drag.pointerY) / drag.scale;
    if (Math.max(Math.abs(offset), Math.abs(verticalOffset)) > iosFeedGesture.tapSlop) suppressClick.current = true;
    if (drag.axis === "pending") {
      if (!suppressClick.current) return;
      drag.axis = Math.abs(offset) > Math.abs(verticalOffset) ? "horizontal" : "vertical";
    }
    if (drag.axis !== "horizontal") return;
    event.preventDefault();
    if (!event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.setPointerCapture?.(event.pointerId);
    let position = drag.position + offset;
    const end = -(count - 1) * ((event.currentTarget.clientWidth || width) + iosFeedGesture.pageGap);
    if (position > 0) position *= iosFeedGesture.edgeResistance;
    else if (position < end) position = end + (position - end) * iosFeedGesture.edgeResistance;
    dragOffsetRef.current = offset;
    x.set(position);
  };

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !enabled || count < 2) return;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || dragStartRef.current) return;
      const state = wheel.current;
      if (event.timeStamp - state.time > iosFeedGesture.wheelIdleMs) {
        state.total = 0;
        state.axis = "pending";
        state.advanced = false;
      }
      state.time = event.timeStamp;
      if (state.axis === "pending") state.axis = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? "horizontal" : "vertical";
      if (state.axis !== "horizontal") return;
      event.preventDefault();
      if (state.advanced) return;
      const currentWidth = viewport.clientWidth || width;
      const scale = viewport.clientWidth ? viewport.getBoundingClientRect().width / viewport.clientWidth || 1 : 1;
      // Discrete line/page wheel input expresses a page step; trackpads use pixels.
      state.total += event.deltaX * (event.deltaMode ? currentWidth : 1 / scale);
      if (Math.abs(state.total) < Math.min(iosFeedGesture.pageThresholdMax, currentWidth * iosFeedGesture.pageThresholdRatio)) return;
      state.advanced = true;
      moveTo(activeIndexRef.current + (state.total > 0 ? 1 : -1), "wheel");
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [count, enabled, moveTo, width]);

  useEffect(() => {
    const cancel = () => finishDrag(true);
    const onVisibilityChange = () => { if (document.hidden) cancel(); };
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [finishDrag]);
  useEffect(() => () => { releasePointer(); x.stop(); }, [releasePointer, x]);

  const finishPointer = (event: PointerEvent<HTMLDivElement>, cancelled = false) => {
    if (dragStartRef.current?.pointerId === event.pointerId) finishDrag(cancelled);
  };
  return {
    activeIndex, isDragging, viewportRef, x, moveTo,
    pointerHandlers: {
      onPointerDown, onPointerMove,
      onPointerUp: (event: PointerEvent<HTMLDivElement>) => finishPointer(event),
      onPointerCancel: (event: PointerEvent<HTMLDivElement>) => finishPointer(event, true),
      onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => finishPointer(event, true),
      onPointerLeave: (event: PointerEvent<HTMLDivElement>) => {
        if (!event.currentTarget.hasPointerCapture?.(event.pointerId)) finishPointer(event, true);
      },
      onClickCapture: (event: MouseEvent<HTMLDivElement>) => {
        if (enabled && count > 1 && suppressClick.current && event.detail > 0) { event.preventDefault(); event.stopPropagation(); }
      },
      onDragStart: (event: DragEvent<HTMLDivElement>) => { if (enabled && count > 1) event.preventDefault(); },
    },
  };
}
