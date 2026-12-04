import { useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent, KeyboardEvent } from "react";
import { scrollbarGeometry } from "./scrollbarGeometry";

export function useScrollbar() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; y: number; scroll: number } | null>(null);
  const [geometry, setGeometry] = useState(() => scrollbarGeometry(0, 0, 0, 0));
  const [scroll, setScroll] = useState(0);
  const [dragging, setDragging] = useState(false);

  function measure() {
    const v = viewportRef.current;
    const t = trackRef.current;
    return v && t ? scrollbarGeometry(v.clientHeight, v.scrollHeight, t.clientHeight, v.scrollTop) : scrollbarGeometry(0, 0, 0, 0);
  }

  useLayoutEffect(() => {
    const v = viewportRef.current;
    const c = contentRef.current;
    const t = trackRef.current;
    if (!v || !c || !t) return;
    const update = () => {
      setGeometry(measure());
      setScroll(v.scrollTop);
    };
    const observer = new ResizeObserver(update);
    observer.observe(v);
    observer.observe(c);
    observer.observe(t);
    v.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      v.removeEventListener("scroll", update);
    };
  }, []);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    const v = viewportRef.current;
    if (!v || e.button !== 0 || drag.current) return;
    const g = measure();
    if (!g.travel || !g.maxScroll) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
    // Klick utanför handtaget centrerar handtaget kring pekaren.
    if (y < g.offset || y > g.offset + g.thumb) {
      v.scrollTop = (y - g.thumb / 2) / g.travel * g.maxScroll;
    }
    drag.current = { id: e.pointerId, y: e.clientY, scroll: v.scrollTop };
    setDragging(true);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const v = viewportRef.current;
    const d = drag.current;
    if (!v || !d || d.id !== e.pointerId) return;
    const g = measure();
    if (g.travel) v.scrollTop = d.scroll + (e.clientY - d.y) * g.maxScroll / g.travel;
  }

  function stop(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const v = viewportRef.current;
    if (!v) return;
    const positions: Record<string, number> = {
      ArrowDown: v.scrollTop + 40, ArrowUp: v.scrollTop - 40,
      PageDown: v.scrollTop + v.clientHeight, PageUp: v.scrollTop - v.clientHeight,
      Home: 0, End: v.scrollHeight,
    };
    if (!Object.prototype.hasOwnProperty.call(positions, e.key)) return;
    e.preventDefault();
    v.scrollTop = positions[e.key];
  }

  return { viewportRef, contentRef, trackRef, geometry, scroll, dragging,
    onPointerDown, onPointerMove, stop, onKeyDown };
}
