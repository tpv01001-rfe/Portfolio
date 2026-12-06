import type { DragConstraint } from "./dragConstraints";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Point2 } from "../../math/point";
import { DragController, type DragSession } from "./dragController";

type Mapper = (client: Point2) => Point2;
const clientPoint = (e: PointerEvent): Point2 => ({ x: e.clientX, y: e.clientY });

export function useDrag(onPosition: (id: string, position: Point2) => void) {
    const [controller] = useState(() => new DragController());
    const [session, setSession] = useState<DragSession | null>(null);
    const [last, setLast] = useState("Redo");
    const capture = useRef<Element | null>(null);
    const mapper = useRef<Mapper | null>(null);
    const callback = useRef(onPosition);
    callback.current = onPosition;

    function finish(cancel: boolean, pointerId: number) {
        const result = cancel ? controller.cancel(pointerId) : controller.end(pointerId);
        if (!result) return;
        if (cancel && result.phase === "dragging") callback.current(result.id, result.position);
        const element = capture.current;
        capture.current = null;
        mapper.current = null;
        setSession(null);
        setLast(cancel ? "Avbruten" : result.phase === "pending" ? "Klick" : "Släppt");
        if (element?.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
    }

    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (e.key === "Escape" && controller.current) finish(true, controller.current.pointerId);
        };
        window.addEventListener("keydown", key);
        return () => {
            window.removeEventListener("keydown", key);
            const s = controller.current;
            if (s) {
                controller.cancel(s.pointerId);
                if (capture.current?.hasPointerCapture(s.pointerId)) capture.current.releasePointerCapture(s.pointerId);
            }
        };
    }, [controller]);

    function update(e: PointerEvent) {
        if (!mapper.current) return;
        const p = clientPoint(e);
        const result = controller.move(e.pointerId, p, mapper.current(p));
        if (!result) return;
        setSession(result);
        if (result.phase === "dragging") callback.current(result.id, result.position);
    }

    function bind(id: string, origin: Point2, map: Mapper, constraint?: DragConstraint) {
        return {
            onPointerDown(e: PointerEvent) {
                e.stopPropagation();
                if (e.button !== 0 || controller.current) return;
                const p = clientPoint(e);
                const result = controller.begin(id, e.pointerId, p, map(p), origin, constraint);
                if (!result) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                capture.current = e.currentTarget;
                mapper.current = map;
                setSession(result);
                setLast("Pointer down");
            },
            onPointerMove(e: PointerEvent) { e.stopPropagation(); update(e); },
            onPointerUp(e: PointerEvent) {
                e.stopPropagation(); update(e); finish(false, e.pointerId);
            },
            onPointerCancel(e: PointerEvent) { e.stopPropagation(); finish(true, e.pointerId); },
            onLostPointerCapture(e: PointerEvent) { finish(true, e.pointerId); },
        };
    }
    return { bind, session, last, cancel: () => {
        if (controller.current) finish(true, controller.current.pointerId);
    } };
}
