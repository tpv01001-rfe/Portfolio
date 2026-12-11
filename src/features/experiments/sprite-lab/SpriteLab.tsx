import { useRef, useState } from "react";
import { Canvas2D } from "../../../shared/graphics2d/Canvas2D";
import type { Canvas2DRenderContext } from "../../../shared/graphics2d/canvas2DTypes";
import type { Viewport2D } from "../../../shared/graphics2d/viewport2D";
import { drawSprite } from "../../../shared/graphics2d/spriteRenderer2D";
import { createSprite, loadSprite } from "../../../shared/sprites/spriteSource";
import type { Sprite } from "../../../shared/sprites/spriteTypes";
import ButtonControl from "../../../shared/ui/controls/ButtonControl";
import SliderControl from "../../../shared/ui/controls/SliderControl";
import "./SpriteLab.css";
import SpriteDesigner from "./SpriteDesigner";
import FileControl from "../../../shared/ui/controls/FileControl";

function createNodeSprite(color: string): Sprite {
    return createSprite(128, 128, ctx => {
        const gold = ctx.createLinearGradient(0, 0, 128, 128);
        gold.addColorStop(0, "#fff0bd");
        gold.addColorStop(0.5, "#c9a35e");
        gold.addColorStop(1, "#76501f");

        ctx.fillStyle = gold;
        ctx.beginPath();
        ctx.arc(64, 64, 60, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(64, 64, 49, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#e4c78c";
        ctx.lineWidth = 2;
        ctx.stroke();
    });
}

function initialViewport(): Viewport2D {
    return { center: { x: 0, y: 0 }, scale: 45 };
}

function SpriteDemo() {
    // Bildresurserna skapas vid montering, inte vid varje rendering.
    const [sprites] = useState(() => ({
        black: createNodeSprite("#14191f"),
        red: createNodeSprite("#a52e3e"),
    }));
    const [image, setImage] = useState<Sprite | null>(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [viewport, setViewport] = useState(initialViewport);
    const [sizeMode, setSizeMode] = useState<"world" | "screen">("screen");
    const [opacity, setOpacity] = useState(1);
    const [size, setSize] = useState(48);
    const requestId = useRef(0);

    async function openImage(file: File): Promise<void> {
        const id = ++requestId.current;
        setError("");
        setBusy(true);

        try {
            const sprite = await loadSprite(file);

            if (id === requestId.current) {
                setImage(sprite);
            }
        } catch {
            if (id === requestId.current) {
                setError("Bilden kunde inte läsas.");
            }
        } finally {
            setBusy(false);
        }
    }

    function render(context: Canvas2DRenderContext): void {
        const width = sizeMode === "screen" ? size : size / 45;

        // Samma bildresurs återanvänds på flera positioner.
        for (let i = 0; i < 5; i++) {
            drawSprite(context, {
                sprite: i % 2 === 0 ? sprites.black : sprites.red,
                position: { x: (i - 2) * 1.65, y: 1.25 },
                width,
                sizeMode,
                opacity,
            });
        }

        // Överlappande instanser visar alfabländning och ritordning.
        for (let i = 0; i < 3; i++) {
            drawSprite(context, {
                sprite: image ?? sprites.black,
                position: { x: (i - 1) * 0.65, y: -1.15 },
                width: width * 1.6,
                sizeMode,
                opacity,
            });
        }
    }


    return (
        <section className="sprite-lab">
            <div className="sprite-lab__actions">
                <ButtonControl variant="toggle" active={sizeMode === "screen"}
                    onClick={() => setSizeMode("screen")}>
                    Screen space
                </ButtonControl>
                <ButtonControl variant="toggle" active={sizeMode === "world"}
                    onClick={() => setSizeMode("world")}>
                    World space
                </ButtonControl>
                <ButtonControl onClick={() => setViewport(initialViewport())}>
                    Återställ vy
                </ButtonControl>
                {/* <label>
                    Lokal bild
                    <input type="file" accept="image/*" onChange={event => {
                        const file = event.currentTarget.files?.[0];
                        if (file) void openImage(file);
                    }} />                    
                </label> */}

                <FileControl
                                label="Importera bild"
                                accept="image/*"
                                variant="toolbar"
                                disabled={busy}
                                onSelect={openImage}
                            />
                <ButtonControl onClick={() => {
                    requestId.current++;
                    setImage(null);
                    setError("");
                }}>Ta bort bild</ButtonControl>
            </div>
            {error && <p role="alert">{error}</p>}
            <div className="sprite-lab__controls">
                <SliderControl label="Storlek" min={16} max={100}
                    value={size} onChange={setSize} />
                <SliderControl label="Opacitet" min={0} max={1} step={0.05}
                    value={opacity} onChange={setOpacity} />
            </div>
            <div className="sprite-lab__stage">
                <Canvas2D viewport={viewport} onViewportChange={setViewport}
                    render={render} showGrid minScale={5} maxScale={300}
                    style={{ width: "100%", height: "100%" }} />
            </div>
            <p>Övre raden: återanvända nodsprites. Nedre raden: överlappande sprites.</p>
        </section>
    );
}

export default function SpriteLab() {
    const [tab, setTab] = useState<"demo" | "designer">("demo");

    return (
        <section className="sprite-lab">
            <div className="sprite-lab__actions">
                <ButtonControl variant="toggle" active={tab === "demo"}
                    onClick={() => setTab("demo")}>Sprite Lab</ButtonControl>
                <ButtonControl variant="toggle" active={tab === "designer"}
                    onClick={() => setTab("designer")}>Sprite Designer</ButtonControl>
            </div>
            <div hidden={tab !== "demo"}><SpriteDemo /></div>
            <div hidden={tab !== "designer"}><SpriteDesigner /></div>
        </section>
    );
}
