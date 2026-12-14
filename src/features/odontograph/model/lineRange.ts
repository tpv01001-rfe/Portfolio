import type { LineSegment } from './inverseWheelConstruction';
import type { PenState } from './patternWheel';

/** Replace a linear range without snapping the untouched boundaries. */
export function paintLineRange(segments: readonly LineSegment[], start: number, end: number, state: PenState): LineSegment[] {
    const result: LineSegment[] = [];
    function append(lengthMm: number, state: PenState, separateStart = false) {
        if (lengthMm <= 0) return;
        const last = result[result.length - 1];
        if (last?.state === state && !separateStart) result[result.length - 1] = { ...last, lengthMm: last.lengthMm + lengthMm };
        else result.push({ state, lengthMm, separateStart });
    }
    let x = 0;
    for (const segment of segments) {
        const next = x + segment.lengthMm;
        const a = Math.max(x, Math.min(next, start));
        const b = Math.max(x, Math.min(next, end));
        const cut = !!segment.separateStart && segment.state === "lifted";
        append(a - x, segment.state, cut);
        append(b - a, state, a === x && cut && state === "lifted");
        append(next - b, segment.state, b === x && cut);
        x = next;
    }
    return result;
}

/** Indices of short runs; first and last runs may form one circular area. */
export function shortLineAreas(segments: readonly LineSegment[], minimum: number): Set<number> {
    const runs: { state: PenState; length: number; indices: number[] }[] = [];
    segments.forEach((s, i) => {
        const last = runs[runs.length - 1];
        if (last?.state === s.state) { last.length += s.lengthMm; last.indices.push(i); }
        else runs.push({ state: s.state, length: s.lengthMm, indices: [i] });
    });
    const first = runs[0], last = runs[runs.length - 1];
    if (runs.length > 1 && first.state === last.state) {
        first.length += last.length; first.indices.push(...last.indices); runs.pop();
    }
    return new Set(runs.filter(r => r.length < minimum - 1e-8).flatMap(r => r.indices));
}

/** Toggle a zero-width geometric boundary, only inside a lifted run. */
export function toggleLineSeparation(segments: readonly LineSegment[], distance: number): LineSegment[] {
    const eps = 1e-8;
    const total = segments.reduce((sum, s) => sum + s.lengthMm, 0);
    if (Math.abs(distance - total) < eps) distance = 0;
    let x = 0;
    for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        const next = x + s.lengthMm;
        if (Math.abs(distance - x) < eps) {
            if (s.state !== "lifted" || segments[(i + segments.length - 1) % segments.length].state !== "lifted") return [...segments];
            return segments.map((r,j) => j === i ? {...r, separateStart: !r.separateStart} : r);
        }
        if (distance > x + eps && distance < next - eps && s.state === "lifted") {
            return [...segments.slice(0,i), {...s,lengthMm:distance-x}, {state:s.state,lengthMm:next-distance,separateStart:true}, ...segments.slice(i+1)];
        }
        x = next;
    }
    return [...segments];
}
