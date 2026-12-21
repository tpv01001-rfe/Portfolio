import { ScrollArea } from "../../../shared/ui/scroll-area/ScrollArea";
import { SelectControl } from "../../../shared/ui/controls/SelectControl";
import { useDrag } from "../../../shared/interaction/drag/useDrag";
import { withinBounds } from "../../../shared/interaction/drag/dragConstraints";
import { paintLineRange, shortLineAreas, toggleLineSeparation } from "../model/lineRange";
import { useMemo, useState, useRef, type MouseEvent } from "react";
import ButtonControl from "../../../shared/ui/controls/ButtonControl";
import { constructWheelGeometry } from "../geometry/inverseWheelGeometry";
import type { LineSegment } from "../model/inverseWheelConstruction";
import type { PatternWheel, PenState } from "../model/patternWheel";

export interface SegmentDraft {
    readonly length: string;
    readonly separateStart?: boolean;
    readonly state: PenState;
}

export function createInitialDraft(diameter: number): SegmentDraft[] {
    const circumference = Math.PI * diameter;
    return [
        { length: String(circumference / 4), state: "writing" },
        { length: String(circumference * 3 / 4), state: "lifted" },
    ];
}

interface Props {
    readonly source: PatternWheel;
    readonly draft: readonly SegmentDraft[];
    readonly onChange: (rows: SegmentDraft[]) => void;
    readonly onApply: () => void;
    readonly pending: boolean;
}

export function InversePatternEditor({
    source,
    draft,
    onChange,
    onApply,
    pending,
}: Props) {
    // Härledda värden från det gemensamma utkastet.
    const circumference = Math.PI * source.driveDiameterMm;
    const lengths = draft.map(row => Number(row.length.replace(",", ".")));
    const total = lengths.reduce((sum, length) => sum + length, 0);
    const remaining = circumference - total;
    const minimum = circumference / (source.referencePositionCount ?? 36);

    // Lokalt UI-tillstånd. Utkastet ägs av föräldern.
    const [focusedRow, setFocusedRow] = useState<number | null>(null);
    const [count, setCount] = useState(source.referencePositionCount ?? 36);
    const [mode, setMode] = useState<PenState | "separate">("lifted");
    const separationMode = mode === "separate";
    const strip = useRef<HTMLDivElement>(null);

    const segments = draft.map((row, i) => ({
        state: row.state,
        separateStart: row.separateStart,
        lengthMm: lengths[i],
    }));
    const complete =
        lengths.every(n => Number.isFinite(n) && n > 0) &&
        Math.abs(remaining) < 1e-9;
    const short = complete ? shortLineAreas(segments, minimum) : new Set<number>();
    // Muskoordinater i intervallet [0, 1] blir positionsindex.
    function positionIndex(x: number) {
        return Math.max(0, Math.min(count - 1, Math.floor(x * count)));
    }

    // Omvandlar domänmodellen LineSegment till editorns
    // redigeringsmodell SegmentDraft, där längden lagras som text.
    // Alternativt funktionsnamn: lineSegmentsToDraft.
    function toDraft(rows: readonly LineSegment[]): SegmentDraft[] {
        return rows.map(segment => ({
            state: segment.state,
            separateStart: segment.separateStart,
            length: String(segment.lengthMm),
        }));
    }

    const drag = useDrag(() => {}, (session, cancelled) => {
        if (cancelled || !complete || mode === "separate") {
            return;
        }

        const first = positionIndex(session.origin.x);
        const last = positionIndex(session.position.x);
        const start = Math.min(first, last) * circumference / count;
        const end = (Math.max(first, last) + 1) * circumference / count;

        const painted = paintLineRange(segments, start, end, mode);
        onChange(toDraft(painted));
    });

    function mapPointer(point: { x: number; y: number }) {
        const rect = strip.current!.getBoundingClientRect();

        return {
            x: (point.x - rect.left) / rect.width,
            y: 0,
        };
    }

    const markers = segments.map((segment, i) => ({
        active: segment.separateStart && segment.state === "lifted",
        x: lengths.slice(0, i).reduce((a, b) => a + b, 0) / circumference * 100,
    }));

    const selection = drag.session
        ? [positionIndex(drag.session.origin.x), positionIndex(drag.session.position.x)]
        : null;

    // Kontrollera även att kontur och mesh kan konstrueras.
    const validation = useMemo(() => {
        try {
            constructWheelGeometry(source, draft.map(row => ({
                state: row.state, separateStart: row.separateStart, lengthMm: Number(row.length.replace(",", ".")),
            })), { id: "inverse-preview", name: "Förhandskontroll" });
            return null;
        } catch (error) {
            return error instanceof Error ? error.message : "Okänt konstruktionsfel";
        }
    }, [source, draft]);

    function update(index: number, patch: Partial<SegmentDraft>) {
        onChange(draft.map((row, i) => i === index ? { ...row, ...patch } : row));
    }

    function fillLast() {
        const length = circumference - lengths.slice(0, -1).reduce((a, b) => a + b, 0);
        if (Number.isFinite(length) && length > 0) update(draft.length - 1, { length: String(length) });
    }

    function formatLength(n: number) {
        return Number.isFinite(n) ? n.toFixed(3) : "—";
    }

    function changeCount(value: number) {
        if (!drag.session) {
            setCount(value);
        }
    }

    function restoreReference() {
        const n = source.referencePositionCount ?? 36;
        setCount(n);

        onChange(Array.from({ length: n }, () => ({
            state: "lifted",
            length: String(circumference / n),
            separateStart: true,
        })));
    }

    function mergeSeparations() {
        onChange(draft.map(row => ({ ...row, separateStart: false })));
    }

    function handleStripClick(event: MouseEvent<HTMLDivElement>) {
        if (!complete || !separationMode) {
            return;
        }

        const rect = event.currentTarget.getBoundingClientRect();
        const relativeX = (event.clientX - rect.left) / rect.width;
        const boundary = Math.max(0, Math.min(count, Math.round(relativeX * count)));
        const distance = boundary * circumference / count;

        onChange(toDraft(toggleLineSeparation(segments, distance)));
    }

    function displayLength(i: number) {
        const row = draft[i];

        if (focusedRow === i || !Number.isFinite(lengths[i]) || row.length.trim() === "") {
            return row.length;
        }

        return String(Number(lengths[i].toFixed(6)));
    }

    function addSegment() {
        const last = draft[draft.length - 1];
        onChange([...draft, {
            length: "1",
            state: last.state === "writing" ? "lifted" : "writing",
        }]);
    }

    function removeSegment(i: number) {
        onChange(draft.filter((_, j) => i !== j));
    }

    function stripHint() {
        if (!complete) return "Fyll ett helt varv för musredigering.";
        if (selection) return `${Math.abs(selection[0] - selection[1]) + 1} positioner`;
        if (separationMode) return "Klicka nära en rutgräns för separation.";
        return "Klicka eller dra · Escape avbryter";
    }

    const countOptions = Array.from(new Set([
        source.referencePositionCount ?? 36, 36, 48, 72, 90, 108, 144,
    ]))
        .sort((a, b) => a - b)
        .map(n => ({ value: n, label: String(n) }));

    const dragBindings = complete && !separationMode
        ? drag.bind("line", mapPointer, mapPointer, withinBounds({ x: 0, y: 0 }, { x: 1, y: 0 }))
        : {};

    return (
        <section className="inverse-editor">
            <p>
                Ø {source.driveDiameterMm} mm · Varv {formatLength(circumference)} mm<br />
                Minsta sammanhängande område: {formatLength(minimum)} mm
            </p>

            <div className="inverse-paint-controls">
                <SelectControl
                    inlineMenu
                    label="Indelning"
                    value={count}
                    options={countOptions}
                    onChange={changeCount}
                />
            </div>

            <div className="inverse-actions" role="group" aria-label="Redigeringsläge">
                {([ ["writing", "Skriv"], ["lifted", "Lyft"], ["separate", "Separera"] ] as const)
                    .map(([value, label]) => (
                        <ButtonControl
                            key={value}
                            variant="toggle"
                            active={mode === value}
                            disabled={!!drag.session}
                            onClick={() => setMode(value)}
                        >
                            {label}
                        </ButtonControl>
                    ))}
            </div>

            <div className="inverse-actions">
                <ButtonControl onClick={restoreReference}>Referensdelning</ButtonControl>
                <ButtonControl onClick={mergeSeparations}>Sammanfoga</ButtonControl>
            </div>

            <div
                ref={strip}
                className="inverse-strip inverse-paint-strip"
                aria-label="Linjemönster: klicka eller dra"
                onClick={handleStripClick}
                {...dragBindings}
            >
                {draft.map((row, i) => (
                    <span
                        key={i}
                        className={short.has(i) ? "too-short" : row.state}
                        style={{ flexGrow: Number.isFinite(lengths[i]) && lengths[i] > 0 ? lengths[i] : 0 }}
                    />
                ))}

                <div className="inverse-grid" style={{ backgroundSize: `${100 / count}% 100%` }} />

                {complete && markers.map((marker, i) => marker.active && (
                    <div key={i} className="inverse-cut" style={{ left: `${marker.x}%` }} />
                ))}

                {selection && (
                    <div
                        className="inverse-selection"
                        style={{
                            left: `${Math.min(...selection) * 100 / count}%`,
                            width: `${(Math.abs(selection[0] - selection[1]) + 1) * 100 / count}%`,
                        }}
                    />
                )}
            </div>

            <small>{stripHint()}</small>

            <ScrollArea
                className="inverse-rows-scroll"
                contentClassName="inverse-rows"
                label="Linjesegment"
            >
                {draft.map((row, i) => (
                    <div className="inverse-row" key={i}>
                        <SelectControl<PenState>
                            inlineMenu
                            ariaLabel={`Tillstånd ${i + 1}`}
                            value={row.state}
                            options={[{ value: "writing", label: "Skriv" }, { value: "lifted", label: "Lyft" }]}
                            onChange={state => update(i, { state })}
                        />
                        <input
                            aria-label={`Längd ${i + 1} i mm`}
                            inputMode="decimal"
                            value={displayLength(i)}
                            onFocus={() => setFocusedRow(i)}
                            onBlur={() => setFocusedRow(null)}
                            onChange={event => update(i, { length: event.target.value })}
                        />
                        <ButtonControl
                            variant="ghost"
                            aria-label={`Ta bort segment ${i + 1}`}
                            disabled={draft.length === 1}
                            onClick={() => removeSegment(i)}
                        >
                            ×
                        </ButtonControl>
                    </div>
                ))}
            </ScrollArea>

            <p>Använt: {formatLength(total)} mm · Kvar: {formatLength(remaining)} mm</p>

            <div className="inverse-actions">
                <ButtonControl onClick={addSegment}>+ Segment</ButtonControl>
                <ButtonControl onClick={fillLast}>Fyll sista</ButtonControl>
                <ButtonControl onClick={() => onChange(createInitialDraft(source.driveDiameterMm))}>Exempel</ButtonControl>
            </div>

            <p role="status">
                {validation ?? (pending ? "Giltigt utkast – generera för att visa." : "Giltigt mönster.")}
            </p>
            <ButtonControl disabled={validation !== null || !pending} onClick={onApply}>
                Generera hjul
            </ButtonControl>
            {pending && <small>Vyerna visar senast genererade mönster.</small>}
        </section>
    );
}
