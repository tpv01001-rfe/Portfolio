import { useRef, useState, type ComponentProps } from "react";
import { Canvas2D } from "../../../shared/graphics2d/Canvas2D";
import type { Viewport2D } from "../../../shared/graphics2d/viewport2D";
import type { Point2 } from "../../../shared/math/point";
import ButtonControl from "../../../shared/ui/controls/ButtonControl";
import { Viewport } from "../../../shared/ui/workspace/Viewport";
import { useDrag } from "../../../shared/interaction/drag/useDrag";
import { alongAxis, composeConstraints, withinBounds, radialSnap } from "../../../shared/interaction/drag/dragConstraints";
import "./DragLab.css";
import ElasticTree from "./ElasticTree";

// De två tillåtna radierna i Radial Snap.
const inner = 2.4;
const outer = 3.2;

// Varje punkt har en egen fast radiell enhetsvektor.
const axisFor = (id: string): Point2 => {
    const a = Number(id.slice(1)) * Math.PI / 6;
    return {
        x: Math.cos(a), y: Math.sin(a)
    };
};

// Tolv punkter med alternerande inre och yttre radie.
const initialRadial = (): Record<string, Point2> => Object.fromEntries(Array.from({
    length: 12
}, (_, i) => {
    const id = `R${i}`;
    const u = axisFor(id);
    const r = i % 2 === 0 ? outer : inner;
    return [id, {
            x: r * u.x, y: r * u.y
        }];
}));
const initialBoxes = (): Record<string, Point2> => ({
    A: {
        x: 18, y: 24
    }, B: {
        x: 105, y: 90
    }, C: {
        x: 192, y: 42
    }
});
const initialPoints = (): Record<string, Point2> => ({
    P0: {
        x: -3, y: -1
    }, P1: {
        x: -2, y: 2
    }, P2: {
        x: 2, y: 2
    }, P3: {
        x: 3, y: -1
    }
});
const initialView = (): Viewport2D => ({
    center: {
        x: 0, y: 0
    }, scale: 35
});
export default function DragLab() {
    const [mode, setMode] = useState<"html" | "geometry" | "radial" | "elastic">("html");
    const [constraintMode, setConstraintMode] = useState<"free" | "x" | "y" | "bounds">("free");
    const [radial, setRadial] = useState(initialRadial);
    const [boxes, setBoxes] = useState(initialBoxes);
    const [points, setPoints] = useState(initialPoints);
    const [viewport, setViewport] = useState(initialView);
    const stage = useRef<HTMLDivElement>(null);
    const stageSvg = useRef<SVGSVGElement | null>(null);

    // Uppdatera rätt modell utan att mutera tidigare React-state.
    const drag = useDrag((id, position) => {
        if (id.startsWith("R"))
            setRadial(old => ({
                ...old, [id]: position
            }));
        else if (id.startsWith("P"))
            setPoints(old => ({
                ...old, [id]: position
            }));
        else
            setBoxes(old => ({
                ...old, [id]: position
            }));
    });
    const s = drag.session;

    // Avbryt först en eventuell aktiv dragning.
    const reset = () => {
        drag.cancel();
        if (mode === "html")
            setBoxes(initialBoxes());
        else {
            if (mode === "radial")
                setRadial(initialRadial());
            else
                setPoints(initialPoints());
            setViewport(initialView());
        }
    };
    const fmt = (p?: Point2) => p ? `${p.x.toFixed(2)}, ${p.y.toFixed(2)}` : "–";
    // Canvas ritar geometrin i världskoordinater.
    const renderGeometry: ComponentProps<typeof Canvas2D>["render"] = ({ ctx, viewport: view }) => {
        if (mode === "radial") {
            ctx.lineWidth = 1 / view.scale;
            ctx.setLineDash([4 / view.scale, 4 / view.scale]);
            for (const radius of [inner, outer]) {
                ctx.strokeStyle = radius === outer ? "#c9a35e" : "#607d91";
                ctx.beginPath();
                ctx.arc(0, 0, radius, 0, 2 * Math.PI);
                ctx.stroke();
            }
            ctx.setLineDash([]);
            for (const [id, p] of Object.entries(radial)) {
                const u = axisFor(id);
                ctx.strokeStyle = "#607d91";
                ctx.beginPath();
                ctx.moveTo(inner * u.x, inner * u.y);
                ctx.lineTo(outer * u.x, outer * u.y);
                ctx.stroke();
                ctx.strokeStyle = "#c9a35e";
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(p.x, p.y);
                ctx.stroke();
            }
            return;
        }
        const { P0, P1, P2, P3 } = points;
        ctx.lineWidth = 1 / view.scale;
        ctx.strokeStyle = "#607d91";
        ctx.setLineDash([4 / view.scale, 4 / view.scale]);
        ctx.beginPath();
        ctx.moveTo(P0.x, P0.y);
        ctx.lineTo(P1.x, P1.y);
        ctx.lineTo(P2.x, P2.y);
        ctx.lineTo(P3.x, P3.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "#4de3c3";
        ctx.lineWidth = 2 / view.scale;
        ctx.beginPath();
        ctx.moveTo(P0.x, P0.y);
        ctx.bezierCurveTo(P1.x, P1.y, P2.x, P2.y, P3.x, P3.y);
        ctx.stroke();
    };

    // SVG ritar kontrollpunkter och tar emot pekarhändelser.
    const renderOverlay: NonNullable<
        ComponentProps<typeof Canvas2D>["overlay"]
    > = ({ worldToScreen, screenToWorld }) => {
        const model = mode === "radial" ? radial : points;

        return Object.entries(model).map(([id, p]) => {
            const q = worldToScreen(p);

            // Invers SVG-transformation: client -> lokal -> world.
            const map = (client: Point2): Point2 => {
                const matrix = stageSvg.current?.getScreenCTM();

                if (!matrix) {
                    return p;
                }

                const local = new DOMPoint(client.x, client.y)
                    .matrixTransform(matrix.inverse());

                return screenToWorld(local);
            };

            const constraint = mode === "radial"
                ? radialSnap({ x: 0, y: 0 }, axisFor(id), inner, outer)
                : undefined;

            return (
                <g key={id}>
                    <circle
                        cx={q.x}
                        cy={q.y}
                        r={5}
                        fill={s?.id === id ? "#fff0cf" : "#c9a35e"}
                    />
                    <text
                        x={q.x + 10}
                        y={q.y - 8}
                        fill="#e4c78c"
                        fontSize={12}
                    >
                        {id}
                    </text>
                    {/* Osynlig, större träffyta för pekaren. */}
                    <circle
                        cx={q.x}
                        cy={q.y}
                        r={14}
                        fill="transparent"
                        pointerEvents="all"
                        className="drag-lab__handle"
                        {...drag.bind(id, p, map, constraint)}
                        ref={element => {
                            if (element) {
                                stageSvg.current = element.ownerSVGElement;
                            }
                        }}
                    />
                </g>
            );
        });
    };

    // HTML-koordinater är lokala CSS-pixlar i arbetsytan.
    function mapHtml(client: Point2): Point2 {
        const rect = stage.current!.getBoundingClientRect();

        return {
            x: client.x - rect.left,
            y: client.y - rect.top,
        };
    }

    function htmlConstraint() {
        if (constraintMode === "free") {
            return undefined;
        }

        return composeConstraints(
            ...(constraintMode === "x"
                ? [alongAxis({ x: 1, y: 0 })]
                : constraintMode === "y"
                    ? [alongAxis({ x: 0, y: 1 })]
                    : []),
            (position, origin) => withinBounds(
                { x: 0, y: 0 },
                {
                    x: Math.max(0, (stage.current?.clientWidth ?? 66) - 66),
                    y: Math.max(0, (stage.current?.clientHeight ?? 46) - 46),
                }
            )(position, origin)
        );
    }

    const inspector = {
        State: s?.phase ?? "idle",
        Objekt: s?.id ?? "–",
        Pointer: s?.pointerId ?? "–",
        Position: fmt(s?.position),
        Delta: fmt(s?.delta),
        "Avstånd (px)": s?.distance.toFixed(2) ?? "–",
        Händelse: drag.last,
    };

    return (
        <div className="drag-lab">
            <div className="drag-lab__tabs">
                <ButtonControl
                    variant="toggle"
                    active={mode === "html"}
                    onClick={() => {
                        drag.cancel();
                        setMode("html");
                    }}
                >
                    Free drag
                </ButtonControl>

                <ButtonControl
                    variant="toggle"
                    active={mode === "geometry"}
                    onClick={() => {
                        drag.cancel();
                        setMode("geometry");
                    }}
                >
                    Geometry drag
                </ButtonControl>

                <ButtonControl
                    variant="toggle"
                    active={mode === "radial"}
                    onClick={() => {
                        drag.cancel();
                        setMode("radial");
                        setViewport(initialView());
                    }}
                >
                    Radial Snap
                </ButtonControl>
                <ButtonControl
                    variant="toggle"
                    active={mode === "elastic"}
                    onClick={() => {
                        drag.cancel();
                        setMode("elastic");
                    }}
                >
                    Elastic Tree
                </ButtonControl>
            </div>

            {mode === "html" && (
                <div className="drag-lab__tabs">
                    {(["free", "x", "y", "bounds"] as const).map(value => (
                        <ButtonControl
                            key={value}
                            variant="toggle"
                            active={constraintMode === value}
                            onClick={() => {
                                drag.cancel();
                                setBoxes(initialBoxes());
                                setConstraintMode(value);
                            }}
                        >
                            {{ free: "Fri", x: "X-axel", y: "Y-axel", bounds: "Inom ytan" }[value]}
                        </ButtonControl>
                    ))}
                </div>
            )}

            {mode === "elastic" ? <ElasticTree /> : (
            <div className="drag-lab__layout">
                <Viewport
                    title={mode === "html"
                        ? "HTML · CSS-pixlar"
                        : "Canvas2D · världskoordinater"}
                    actions={(
                        <ButtonControl onClick={reset}>Återställ</ButtonControl>
                    )}
                    footer="Dra ett objekt. Escape avbryter och återställer startpositionen."
                >
                    {mode === "html" ? (
                        <div ref={stage} className="drag-lab__stage">
                            {Object.entries(boxes).map(([id, p]) => (
                                <div
                                    key={id}
                                    className="drag-lab__object"
                                    data-active={s?.id === id}
                                    style={{ left: p.x, top: p.y }}
                                    {...drag.bind(id, p, mapHtml, htmlConstraint())}
                                >
                                    {id}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <Canvas2D
                            viewport={viewport}
                            onViewportChange={next => {
                                if (!s) {
                                    setViewport(next);
                                }
                            }}
                            style={{ width: "100%", height: "100%" }}
                            showGrid
                            minScale={5}
                            maxScale={300}
                            render={renderGeometry}
                            overlay={renderOverlay}
                        />
                    )}
                </Viewport>

                <aside className="drag-lab__inspector">
                    <h3>Drag inspector</h3>
                    <dl>
                        {Object.entries(inspector).map(([k, v]) => (
                            <div key={k}>
                                <dt>{k}</dt>
                                <dd>{v}</dd>
                            </div>
                        ))}
                    </dl>

                    {mode === "radial" && (
                        <p>
                            Radier: {inner} / {outer}. Mittpunkt: {(inner + outer) / 2}.
                            Endast två lägen per punkt.
                        </p>
                    )}
                    <p>
                        Tröskel: 4 CSS-pixlar. Position och delta anges i experimentets koordinatsystem.
                    </p>
                </aside>
            </div>
            )}
        </div>
    );
}
