import type { DragConstraint } from "./dragConstraints";
import type { Point2 } from "../../math/point";
export type DragPhase = "idle" | "pending" | "dragging";
export interface DragSession {
    readonly id: string;
    readonly pointerId: number;
    readonly phase: Exclude<DragPhase, "idle">;
    readonly startClient: Point2;
    readonly startPointer: Point2;
    readonly origin: Point2;
    readonly position: Point2;
    readonly delta: Point2;
    readonly distance: number;
}
// Motorn arbetar med koordinater, inte med HTML-element.
export class DragController {

    // Begränsningen hör till den aktuella dragoperationen.
    private constraint: DragConstraint | undefined;
    private session: DragSession | null = null;
    private readonly threshold: number;
    constructor(threshold = 4) {
        this.threshold = threshold;
    }
    get current(): DragSession | null {
        return this.session;
    }

    // Spara startläget. En andra pekare får inte ta över sessionen.
    begin(id: string, pointerId: number, client: Point2, pointer: Point2, origin: Point2, constraint?: DragConstraint): DragSession | null {
        if (this.session)
            return null;
        this.constraint = constraint;
        return this.session = {
            id, pointerId, phase: "pending", startClient: {
                ...client
            },
            startPointer: {
                ...pointer
            }, origin: {
                ...origin
            },
            position: {
                ...origin
            }, delta: {
                x: 0, y: 0
            }, distance: 0,
        };
    }

    // Tröskeln mäts i CSS-pixlar, förflyttningen i modellens koordinater.
    move(pointerId: number, client: Point2, pointer: Point2): DragSession | null {
        const s = this.session;
        if (!s || s.pointerId !== pointerId)
            return null;
        const distance = Math.hypot(client.x - s.startClient.x, client.y - s.startClient.y);
        const dragging = s.phase === "dragging" || distance >= this.threshold;
        const delta = dragging ? {
            x: pointer.x - s.startPointer.x,
            y: pointer.y - s.startPointer.y,
        } : {
            x: 0, y: 0
        };

        // Utgå alltid från startpositionen för att undvika ackumulerade fel.
        const proposed = {
            x: s.origin.x + delta.x, y: s.origin.y + delta.y
        };

        // Applicera begränsningen först när dragningen har startat.
        const position = dragging && this.constraint ? this.constraint(proposed, s.origin) : proposed;
        return this.session = {
            ...s, distance, delta: {
                x: position.x - s.origin.x, y: position.y - s.origin.y
            },
            phase: dragging ? "dragging" : "pending",
            position,
        };
    }

    // Avsluta sessionen men returnera resultatet till adaptern.
    end(pointerId: number): DragSession | null {
        if (this.session?.pointerId !== pointerId)
            return null;
        const result = this.session;
        this.session = null;
        this.constraint = undefined;
        return result;
    }

    // Återställ den ursprungliga positionen.
    cancel(pointerId: number): DragSession | null {
        const s = this.end(pointerId);
        return s && {
            ...s, position: s.origin, delta: {
                x: 0, y: 0
            }
        };
    }
}
