import { TAU, copyPatternWheel, paperDistanceToAngle, angleToPaperDistance, validatePatternWheel, type PatternWheel, type PatternInterval, type PenState } from "./patternWheel";
import { DEFAULT_REFERENCE_POSITION_COUNT } from "./toothPattern";
import { validateCount } from "./toothPositions";

export interface LineSegment {
    readonly lengthMm: number;
    readonly separateStart?: boolean;
    readonly state: PenState;
}
export interface InverseConstructionOptions {
    readonly id: string;
    readonly name: string;
}
const EPSILON = 1e-9; // radians

export function getPatternLength(segments: readonly LineSegment[]): number {
    if (!segments.length) throw new RangeError("Linjemönstret är tomt.");
    let total = 0;
    for (const segment of segments) {
        if (!Number.isFinite(segment.lengthMm) || segment.lengthMm <= 0)
            throw new RangeError("Segmentlängden måste vara ändlig och positiv.");
        if (segment.state !== "writing" && segment.state !== "lifted")
            throw new RangeError("Ogiltigt penntillstånd.");
        total += segment.lengthMm;
    }
    if (!Number.isFinite(total)) throw new RangeError("Total längd är för stor.");
    return total;
}

/** Intervallen måste redan vara ordnade och täcka ett varv. */
function validateCircularAreas(intervals: readonly PatternInterval[], referenceCount: number): void {
    const minimum = TAU / referenceCount;
    const runs: { state: PenState; span: number }[] = [];
    for (const i of intervals) {
        const last = runs[runs.length - 1];
        if (last?.state === i.state) last.span += i.endAngle - i.startAngle;
        else runs.push({ state: i.state, span: i.endAngle - i.startAngle });
    }
    const first = runs[0];
    const last = runs[runs.length - 1];
    if (runs.length > 1 && first.state === last.state) {
        first.span += last.span;
        runs.pop();
    }
    for (const run of runs) {
        if (run.span < minimum - EPSILON)
            throw new RangeError(`Området (${run.state}) är mindre än referenstaggen.`);
    }
}

/** Fri längdkonstruktion: ingen skalning, ingen ändring av drivhjul eller snap. */
export function constructWheelFromLineSegments(
    source: PatternWheel,
    segments: readonly LineSegment[],
    options: InverseConstructionOptions,
): PatternWheel {
    const total = getPatternLength(segments);
    const diameter = source.driveDiameterMm;
    const referenceCount = source.referencePositionCount ?? DEFAULT_REFERENCE_POSITION_COUNT;
    validateCount(referenceCount);
    if (Math.abs(paperDistanceToAngle(total, diameter) - TAU) > EPSILON)
        throw new RangeError("Linjemönstret måste motsvara exakt ett hjulvarv.");

    const intervals: PatternInterval[] = [];
    let distance = 0;
    let start = 0;
    for (let i = 0; i < segments.length; i++) {
        const segment = segments[i];
        distance += segment.lengthMm;
        const end = i === segments.length - 1 ? TAU : paperDistanceToAngle(distance, diameter);
        if (end <= start || end > TAU) throw new RangeError("Ogiltig vinkelgräns.");
        const previous = intervals[intervals.length - 1];
        if (previous?.state === segment.state && !(segment.state === "lifted" && segment.separateStart)) {
            intervals[intervals.length - 1] = { ...previous, endAngle: end };
        } else {
            intervals.push({ id: `inverse-${i}`, startAngle: start, endAngle: end, state: segment.state, separateStart: segment.state === "lifted" && segment.separateStart });
        }
        start = end;
    }
    validateCircularAreas(intervals, referenceCount);
    const wheel: PatternWheel = {
        ...copyPatternWheel(source, options.id, options.name),
        patternNumber: null,
        positionCount: undefined,
        referencePositionCount: referenceCount,
        intervals,
    };
    const errors = validatePatternWheel(wheel);
    if (errors.length) throw new Error(errors.join("; "));
    return wheel;
}

/** Återger intervallen i pappersdomänen med samma nollpunkt. */
export function wheelToLineSegments(wheel: PatternWheel): LineSegment[] {
    const errors = validatePatternWheel(wheel);
    if (errors.length) throw new Error(errors.join("; "));
    return wheel.intervals.map(i => ({
        state: i.state,
        separateStart: i.separateStart,
        lengthMm: angleToPaperDistance(i.endAngle - i.startAngle, wheel.driveDiameterMm),
    }));
}
