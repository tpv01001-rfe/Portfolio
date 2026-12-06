import type { Point2 } from "../../math/point";
// En constraint arbetar på en föreslagen position, inte på DOM.
export type DragConstraint = (position: Point2, origin: Point2) => Point2;

// Kör begränsningarna i angiven ordning.
export function composeConstraints(...constraints: DragConstraint[]): DragConstraint {
    return (position, origin) => constraints.reduce((p, constraint) => constraint(p, origin), position);
}

// Normalisera axeln och projicera förflyttningen med skalärprodukten.
export function alongAxis(axis: Point2): DragConstraint {
    const length = Math.hypot(axis.x, axis.y);
    if (!Number.isFinite(length) || length === 0)
        throw new Error("Ogiltig dragaxel");
    const u = {
        x: axis.x / length, y: axis.y / length
    };
    return (p, origin) => {
        const s = (p.x - origin.x) * u.x + (p.y - origin.y) * u.y;
        return {
            x: origin.x + s * u.x, y: origin.y + s * u.y
        };
    };
}

// Begränsa varje koordinat till sitt tillåtna intervall.
export function withinBounds(min: Point2, max: Point2): DragConstraint {
    return p => ({
        x: Math.max(min.x, Math.min(max.x, p.x)),
        y: Math.max(min.y, Math.min(max.y, p.y)),
    });
}

// Vid lika avstånd behålls det första värdet.
export function snapToValues(value: number, values: readonly number[]): number {
    return values.reduce((best, candidate) => Math.abs(candidate - value) < Math.abs(best - value) ? candidate : best, values[0] ?? value);
}
// Fast stråle från centrum: ingen vinkeländring eller negativ radie.
export function radialSnap(center: Point2, axis: Point2, inner: number, outer: number): DragConstraint {
    const length = Math.hypot(axis.x, axis.y);
    if (!Number.isFinite(length) || length === 0 || !Number.isFinite(inner) ||
        !Number.isFinite(outer) || inner < 0 || outer <= inner) {
        throw new Error("Ogiltig radiell constraint");
    }
    const u = {
        x: axis.x / length, y: axis.y / length
    };
    return p => {

        // Signerad projektion från centrum, inte avståndets absolutbelopp.
        const projected = (p.x - center.x) * u.x + (p.y - center.y) * u.y;
        const radius = Math.max(inner, Math.min(outer, projected));
        // Vid exakt mittpunkt väljs yttre radien.
        const snapped = snapToValues(radius, [outer, inner]);
        return {
            x: center.x + snapped * u.x, y: center.y + snapped * u.y
        };
    };
}
