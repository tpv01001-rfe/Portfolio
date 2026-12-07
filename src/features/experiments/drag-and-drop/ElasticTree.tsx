import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Canvas2D } from "../../../shared/graphics2d/Canvas2D";
import type { Viewport2D } from "../../../shared/graphics2d/viewport2D";
import type { Point2 } from "../../../shared/math/point";
import { useDrag } from "../../../shared/interaction/drag/useDrag";
import { SpringSystem } from "../../../shared/physics/springs/springSystem";
import type { SpringNode, SpringEdge } from "../../../shared/physics/springs/springTypes";
import ButtonControl from "../../../shared/ui/controls/ButtonControl";
import SliderControl from "../../../shared/ui/controls/SliderControl";
import CheckboxControl from "../../../shared/ui/controls/CheckboxControl";
import { Viewport } from "../../../shared/ui/workspace/Viewport";

function createTree(): SpringSystem {
    const nodes: SpringNode[] = [];
    const edges: SpringEdge[] = [];

    for (let i = 0; i < 15; i++) {
        const level = Math.floor(Math.log2(i + 1));
        const column = i - (2 ** level - 1);
        const position = {
            x: ((column + 0.5) / 2 ** level - 0.5) * 12,
            y: 3 - level * 2,
        };

        nodes.push({
            id: String(i + 1),
            mass: 1,
            position: { ...position },
            restPosition: { ...position },
            velocity: { x: 0, y: 0 },
            force: { x: 0, y: 0 },
            fixed: false,
        });

        if (i > 0) {
            edges.push({ a: String(Math.floor((i - 1) / 2) + 1), b: String(i + 1) });
        }
    }

    return new SpringSystem(nodes, edges);
}

const initialView = (): Viewport2D => ({ center: { x: 0, y: 0 }, scale: 30 });

// Återanvänder Canvas2D:s befintliga renderingskontrakt.
type CanvasProps = ComponentProps<typeof Canvas2D>;
type CanvasRenderer = CanvasProps["render"];
type OverlayRenderer = NonNullable<CanvasProps["overlay"]>;

// Radier i CSS-pixlar, oberoende av zoomnivån.
const nodeRadius = 13;
const hitRadius = 17;

export default function ElasticTree() {
    const [system] = useState(createTree);
    const [viewport, setViewport] = useState(initialView);
    const [stiffness, setStiffness] = useState(12);
    const [damping, setDamping] = useState(3);
    const [restoring, setRestoring] = useState(2.4);
    const [showRest, setShowRest] = useState(false);
    const [, setFrame] = useState(0);
    const svg = useRef<SVGSVGElement | null>(null);

    const drag = useDrag((id, position) => system.moveNode(id, position));
    const heldId = drag.session?.id;
    const simulation = useRef({ stiffness, damping, restoring, heldId });
    simulation.current = { stiffness, damping, restoring, heldId };

    useEffect(() => {
        let frame = 0;
        let previous = performance.now();
        let accumulator = 0;
        const dt = 1 / 120;

        function animate(now: number) {
            // Fast tidssteg, oberoende av bildskärmens uppdateringsfrekvens.
            accumulator += Math.min(0.05, Math.max(0, (now - previous) / 1000));
            previous = now;

            while (accumulator >= dt) {
                const settings = simulation.current;
                system.step(dt, settings, settings.heldId);
                accumulator -= dt;
            }

            // React uppdaterar Canvas och SVG från samma simulerade tillstånd.
            setFrame(value => value + 1);
            frame = requestAnimationFrame(animate);
        }

        frame = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(frame);
    }, [system]);

    function reset() {
        drag.cancel();
        system.reset();
        setViewport(initialView());
    }

    const render: CanvasRenderer = ({ ctx, viewport: view }) => {
        // Ett uppslag per nod och bildruta, istället för linjär
        // sökning efter båda ändpunkterna för varje fjäder.
        const nodesById = new Map(
            system.nodes.map(node => [node.id, node])
        );

        // Canvas2D använder världskoordinater med positiv y uppåt.
        ctx.lineWidth = 1.5 / view.scale;

        for (const edge of system.edges) {
            const a = nodesById.get(edge.a)!;
            const b = nodesById.get(edge.b)!;
            ctx.strokeStyle = "#7892a6";
            ctx.beginPath();
            ctx.moveTo(a.position.x, a.position.y);
            ctx.lineTo(b.position.x, b.position.y);
            ctx.stroke();
        }

        if (showRest) {
            ctx.strokeStyle = "#c9a35e";
            ctx.setLineDash([3 / view.scale, 3 / view.scale]);

            for (const node of system.nodes) {
                ctx.beginPath();
                ctx.moveTo(node.restPosition.x, node.restPosition.y);
                ctx.lineTo(node.position.x, node.position.y);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(node.restPosition.x, node.restPosition.y, 0.12, 0, 2 * Math.PI);
                ctx.stroke();
            }
            ctx.setLineDash([]);
        }
        // Rita noderna sist så att förbindelserna ligger bakom dem.
        for (const node of system.nodes) {
            const active = heldId === node.id;

            ctx.save();
            ctx.translate(node.position.x, node.position.y);

            // Upphäv zoom och y-invertering lokalt. Cirklar och
            // text får konstant storlek och texten blir rättvänd.
            ctx.scale(1 / view.scale, -1 / view.scale);

            ctx.beginPath();
            ctx.arc(0, 0, nodeRadius, 0, 2 * Math.PI);
            ctx.fillStyle = active ? "#205c53" : "#233748";
            ctx.fill();

            ctx.lineWidth = 1;
            ctx.strokeStyle = active ? "#4de3c3" : "#c9a35e";
            ctx.stroke();

            ctx.fillStyle = "#e4edf4";
            ctx.font = "11px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(node.id, 0, 0);

            ctx.restore();
        }
    };

    // SVG ansvarar enbart för träffytor och pointer events.
    const overlay: OverlayRenderer = (
        { worldToScreen, screenToWorld }
    ) => {
        function map(client: Point2): Point2 {
            const matrix = svg.current?.getScreenCTM();

            if (!matrix) {
                return screenToWorld(client);
            }

            const local = new DOMPoint(client.x, client.y)
                .matrixTransform(matrix.inverse());

            return screenToWorld(local);
        }

        return system.nodes.map(node => {
            const p = worldToScreen(node.position);

            // Stabilt ID bevarar träffytan under pointer capture.
            return (
                <circle
                    key={node.id}
                    cx={p.x}
                    cy={p.y}
                    r={hitRadius}
                    fill="transparent"
                    pointerEvents="all"
                    className="drag-lab__handle"
                    ref={element => {
                        if (element) {
                            svg.current = element.ownerSVGElement;
                        }
                    }}
                    {...drag.bind(node.id, node.position, map)}
                />
            );
        });
    };

    return (
        <div className="drag-lab__layout">
            <Viewport
                title="Elastic Tree · riktade fjädrar"
                actions={<ButtonControl onClick={reset}>Återställ</ButtonControl>}
                footer="Dra en nod och släpp. Escape återställer den greppade noden."
            >
                <Canvas2D
                    viewport={viewport}
                    onViewportChange={next => {
                        if (!drag.session) {
                            setViewport(next);
                        }
                    }}
                    style={{ width: "100%", height: "100%" }}
                    showGrid
                    minScale={5}
                    maxScale={150}
                    render={render}
                    overlay={overlay}
                />
            </Viewport>
            <aside className="drag-lab__inspector">
                <h3>Fjädersystem</h3>
                <SliderControl label="Fjäderstyvhet" min={2} max={35} step={1} value={stiffness} onChange={setStiffness} />
                <SliderControl label="Dämpning" min={0} max={10} step={0.1} value={damping} onChange={setDamping} />
                <SliderControl label="Återställande kraft" min={0} max={10} step={0.1} value={restoring} onChange={setRestoring} />
                <CheckboxControl label="Jämviktspositioner" checked={showRest} onChange={setShowRest} />
                <p>15 noder · 14 fjädrar · 120 tidssteg/s</p>
                <p>Vid noll återställande kraft kan trädet förskjutas som helhet.</p>
            </aside>
        </div>
    );
}
