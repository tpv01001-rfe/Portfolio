import type { DragConstraint } from "./dragConstraints";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Point2 } from "../../math/point";
import { DragController, type DragSession } from "./dragController";
type Mapper = (client: Point2) => Point2;
const clientPoint = (e: PointerEvent): Point2 => ({
    x: e.clientX, y: e.clientY
});
export function useDrag(onPosition: (id: string, position: Point2) => void, onFinish?: (session: DragSession, cancelled: boolean) => void) {

    // En motorinstans per monterad komponent.
    const [controller] = useState(() => new DragController());
    const [session, setSession] = useState<DragSession | null>(null);
    const [last, setLast] = useState("Redo");
    const capture = useRef<Element | null>(null);
    const mapper = useRef<Mapper | null>(null);

    // Behåll senaste callback utan att byta motorinstans.
    const callback = useRef(onPosition);
    callback.current = onPosition;
    const finishCallback = useRef(onFinish);
    finishCallback.current = onFinish;

    // Avsluta eller återställ innan pointer capture släpps.
    function finish(cancel: boolean, pointerId: number) {
        const result = cancel ? controller.cancel(pointerId) : controller.end(pointerId);
        if (!result)
            return;
        if (cancel && result.phase === "dragging")
            callback.current(result.id, result.position);
        const element = capture.current;
        capture.current = null;
        mapper.current = null;
        setSession(null);
        setLast(cancel ? "Avbruten" : result.phase === "pending" ? "Klick" : "Släppt");
        if (element?.hasPointerCapture(pointerId))
            element.releasePointerCapture(pointerId);
        finishCallback.current?.(result, cancel);
    }

    // Escape och städning när komponenten avmonteras.
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (e.key === "Escape" && controller.current)
                finish(true, controller.current.pointerId);
        };
        window.addEventListener("keydown", key);
        return () => {
            window.removeEventListener("keydown", key);
            const s = controller.current;
            if (s) {
                controller.cancel(s.pointerId);
                if (capture.current?.hasPointerCapture(s.pointerId))
                    capture.current.releasePointerCapture(s.pointerId);
            }
        };
    }, [controller]);

    // Översätt pekarens koordinater innan motorn anropas.
    function update(e: PointerEvent) {
        if (!mapper.current)
            return;
        const p = clientPoint(e);
        const result = controller.move(e.pointerId, p, mapper.current(p));
        if (!result)
            return;
        setSession(result);
        if (result.phase === "dragging")
            callback.current(result.id, result.position);
    }

    // Koppla samma motor till olika HTML- och SVG-element.
    function bind(id: string, origin: Point2 | Mapper, map: Mapper, constraint?: DragConstraint) {
        return {
            onPointerDown(e: PointerEvent) {

                // Hindra exempelvis Canvas2D från att starta panorering.
                e.stopPropagation();
                if (e.button !== 0 || controller.current)
                    return;
                const p = clientPoint(e);
                const result = controller.begin(id, e.pointerId, p, map(p), typeof origin === "function" ? origin(p) : origin, constraint);
                if (!result)
                    return;
                e.currentTarget.setPointerCapture(e.pointerId);
                capture.current = e.currentTarget;
                mapper.current = map;
                setSession(result);
                setLast("Pointer down");
            },
            onPointerMove(e: PointerEvent) {
                e.stopPropagation();
                update(e);
            },
            onPointerUp(e: PointerEvent) {
                e.stopPropagation();
                update(e);
                finish(false, e.pointerId);
            },
            onPointerCancel(e: PointerEvent) {
                e.stopPropagation();
                finish(true, e.pointerId);
            },
            onLostPointerCapture(e: PointerEvent) {
                finish(true, e.pointerId);
            },
        };
    }
    return {
        bind, session, last, cancel: () => {
            if (controller.current)
                finish(true, controller.current.pointerId);
        }
    };
}
