import { useId, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent, ReactNode } from "react";
import ButtonControl from "../controls/ButtonControl";
import "./FloatingPanel.css";

export interface PanelPosition {
    readonly x: number;
    readonly y: number;
}

interface FloatingPanelProps {
    readonly title: string;
    readonly children: ReactNode;
    readonly position: PanelPosition;
    readonly onPositionChange: (position: PanelPosition) => void;
    readonly onClose: () => void;
}

const margin = 8;

// Positionen begränsas i förälderns lokala koordinatsystem.
export function FloatingPanel({
    title,
    children,
    position,
    onPositionChange,
    onClose,
}: FloatingPanelProps) {
    const panelRef = useRef<HTMLElement>(null);
    const titleId = useId();
    const bodyId = useId();
    const [collapsed, setCollapsed] = useState(false);
    const drag = useRef<{
        pointerId: number;
        offsetX: number;
        offsetY: number;
    } | null>(null);

    function constrain(next: PanelPosition): PanelPosition {
        const panel = panelRef.current;
        const stage = panel?.offsetParent;

        if (!panel || !(stage instanceof HTMLElement)) return next;

        return {
            x: Math.max(margin, Math.min(next.x,
                stage.clientWidth - panel.offsetWidth - margin)),
            y: Math.max(margin, Math.min(next.y,
                stage.clientHeight - panel.offsetHeight - margin)),
        };
    }

    // Bevaka både arbetsytan och panelens föränderliga storlek.
    useLayoutEffect(() => {
        const panel = panelRef.current;
        const stage = panel?.offsetParent;
        if (!panel || !(stage instanceof HTMLElement)) return;

        const adjust = () => {
            const next = constrain(position);
            if (next.x !== position.x || next.y !== position.y) {
                onPositionChange(next);
            }
        };

        adjust();
        const observer = new ResizeObserver(adjust);
        observer.observe(stage);
        observer.observe(panel);
        return () => observer.disconnect();
    }, [position, onPositionChange, collapsed]);

    function startDrag(event: PointerEvent<HTMLDivElement>) {
        if (event.button !== 0 || drag.current) return;
        const rect = panelRef.current?.getBoundingClientRect();
        if (!rect) return;

        drag.current = {
            pointerId: event.pointerId,
            offsetX: event.clientX - rect.left,
            offsetY: event.clientY - rect.top,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    function moveDrag(event: PointerEvent<HTMLDivElement>) {
        const current = drag.current;
        const stage = panelRef.current?.offsetParent;
        if (!current || current.pointerId !== event.pointerId ||
            !(stage instanceof HTMLElement)) return;

        const rect = stage.getBoundingClientRect();
        onPositionChange(constrain({
            x: event.clientX - rect.left - stage.clientLeft - current.offsetX,
            y: event.clientY - rect.top - stage.clientTop - current.offsetY,
        }));
    }

    function endDrag(event: PointerEvent<HTMLDivElement>) {
        if (drag.current?.pointerId === event.pointerId) drag.current = null;
    }

    return (
        <aside
            ref={panelRef}
            className="floating-panel"
            aria-labelledby={titleId}
            style={{ left: position.x, top: position.y }}
        >
            <header className="floating-panel__header">
                <div
                    className="floating-panel__handle"
                    onPointerDown={startDrag}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    onLostPointerCapture={endDrag}
                >
                    <strong id={titleId}>{title}</strong>
                </div>
                <ButtonControl variant="ghost" aria-controls={bodyId}
                    aria-expanded={!collapsed}
                    aria-label={collapsed ? "Expandera panel" : "Minimera panel"}
                    onClick={() => setCollapsed(value => !value)}>
                    {collapsed ? "+" : "−"}
                </ButtonControl>
                <ButtonControl variant="ghost" aria-label="Stäng panel"
                    onClick={onClose}>×</ButtonControl>
            </header>
            <div id={bodyId} className="floating-panel__body" hidden={collapsed}>
                {children}
            </div>
        </aside>
    );
}
