import { useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from "react";
import { SplitPaneContext } from "./SplitPaneContext";
import "./SplitView.css";

interface SplitViewProps {
    readonly first: ReactNode;
    readonly second: ReactNode;
    readonly initialRatio?: number;
}

const MIN_RATIO = 0.2;
const MAX_RATIO = 0.8;

function clampRatio(value: number): number {
    return Math.max(MIN_RATIO, Math.min(MAX_RATIO, value));
}

export function SplitView({ first, second, initialRatio = 0.55 }: SplitViewProps) {
    const [ratio, setRatio] = useState(() => clampRatio(initialRatio));
    const [maximized, setMaximized] =
        useState<"first" | "second" | null>(null);
    const [dragging, setDragging] = useState(false);
    const gridRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef<{ pointerId: number; offset: number } | null>(null);

    function startDrag(event: PointerEvent<HTMLDivElement>) {
        if (event.button !== 0 || dragRef.current) return;
        const handle = event.currentTarget;
        dragRef.current = {
            pointerId: event.pointerId,
            offset: event.clientX - handle.getBoundingClientRect().left,
        };
        handle.setPointerCapture(event.pointerId);
        setDragging(true);
    }

    function moveDrag(event: PointerEvent<HTMLDivElement>) {
        const drag = dragRef.current;
        const grid = gridRef.current;
        if (!grid || !drag || drag.pointerId !== event.pointerId) return;

        const rect = grid.getBoundingClientRect();
        const available = grid.clientWidth - event.currentTarget.offsetWidth;
        if (available <= 0) return;

        // Avdelarens vänsterkant i gridens lokala koordinatsystem.
        const x = event.clientX - rect.left - grid.clientLeft - drag.offset;
        setRatio(clampRatio(x / available));
    }

    function endDrag(event: PointerEvent<HTMLDivElement>) {
        if (dragRef.current?.pointerId !== event.pointerId) return;
        dragRef.current = null;
        setDragging(false);
    }

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        const step = event.shiftKey ? 0.1 : 0.02;
        switch (event.key) {
            case "ArrowLeft": setRatio(value => clampRatio(value - step)); break;
            case "ArrowRight": setRatio(value => clampRatio(value + step)); break;
            case "Home": setRatio(MIN_RATIO); break;
            case "End": setRatio(MAX_RATIO); break;
            default: return;
        }
        event.preventDefault();
    }

    function toggleMaximized(pane: "first" | "second") {
        setMaximized(current => current === pane ? null : pane);
    }

    const style = {
        "--workspace-ratio": `${ratio * 100}fr`,
        "--workspace-rest": `${(1 - ratio) * 100}fr`,
    } as CSSProperties;

    return (
        <div ref={gridRef} className="workspace-split" style={style}
            data-dragging={dragging}
            data-maximized={maximized ?? "none"}>
            <div className="workspace-split__pane"
                hidden={maximized === "second"}>
                <SplitPaneContext.Provider value={{
                    maximized: maximized === "first",
                    toggleMaximized: () => toggleMaximized("first"),
                }}>
                    {first}
                </SplitPaneContext.Provider>
            </div>
            <div className="workspace-split__handle"
                hidden={maximized !== null}
                role="separator" tabIndex={0}
                aria-label="Fördelning mellan vyerna"
                aria-orientation="vertical"
                aria-valuemin={20} aria-valuemax={80}
                aria-valuenow={Math.round(ratio * 100)}
                onPointerDown={startDrag} onPointerMove={moveDrag}
                onPointerUp={endDrag} onPointerCancel={endDrag}
                onLostPointerCapture={endDrag} onKeyDown={onKeyDown}
                onDoubleClick={() => setRatio(clampRatio(initialRatio))}
            />
            <div className="workspace-split__pane"
                hidden={maximized === "first"}>
                <SplitPaneContext.Provider value={{
                    maximized: maximized === "second",
                    toggleMaximized: () => toggleMaximized("second"),
                }}>
                    {second}
                </SplitPaneContext.Provider>
            </div>
        </div>
    );
}
