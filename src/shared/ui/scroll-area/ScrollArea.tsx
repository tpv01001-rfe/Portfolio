import { useId } from "react";
import type { ReactNode, CSSProperties } from "react";
import { useScrollbar } from "./useScrollbar";
import "./ScrollArea.css";

type ScrollAreaProps = {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  label?: string;
  style?: CSSProperties;
};

export function ScrollArea({ children, className = "", contentClassName = "", label = "Innehåll", style }: ScrollAreaProps) {
  const id = useId();
  const s = useScrollbar();
  const visible = s.geometry.maxScroll > 0 && s.geometry.travel > 0;
  return (
    <div className={`scroll-area ${className}`} style={style}>
      <div id={id} ref={s.viewportRef} className="scroll-area__viewport" tabIndex={0} role="region" aria-label={label}>
        <div ref={s.contentRef} className={`scroll-area__content ${contentClassName}`}>
          {children}
        </div>
      </div>
      <div ref={s.trackRef} className="scroll-area__track"
        data-visible={visible} data-dragging={s.dragging}
        role="scrollbar" aria-label={`Scrolla ${label}`} aria-controls={id}
        aria-orientation="vertical" aria-valuemin={0} aria-valuemax={Math.ceil(s.geometry.maxScroll)}
        aria-valuenow={Math.max(0, Math.min(Math.ceil(s.geometry.maxScroll), Math.round(s.scroll)))}
        aria-hidden={!visible} tabIndex={visible ? 0 : -1}
        onPointerDown={s.onPointerDown} onPointerMove={s.onPointerMove}
        onPointerUp={s.stop} onPointerCancel={s.stop} onLostPointerCapture={s.stop}
        onKeyDown={s.onKeyDown}>
        <div className="scroll-area__thumb" style={{ height: s.geometry.thumb, transform: `translateY(${s.geometry.offset}px)` }} />
      </div>
    </div>
  );
}
