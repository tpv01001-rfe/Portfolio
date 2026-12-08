import { useEffect, useRef } from "react";
import { generateDiscPixels } from "../../../shared/sprites/procedural/discSpriteGenerator";
import { defaultDiscSettings } from "../../../shared/sprites/procedural/discSpriteTypes";
import type { SpriteMaterialRecipe } from "../../../shared/sprites/procedural/discSpriteTypes";
import { matchesMaterial, spritePresets } from "../../../shared/sprites/procedural/spritePresets";
import type { SpriteMaterialPreset } from "../../../shared/sprites/procedural/spritePresets";

interface MaterialTileProps {
    readonly preset: SpriteMaterialPreset;
    readonly selected: boolean;
    readonly onSelect: () => void;
}

function MaterialTile({ preset, selected, onSelect }: MaterialTileProps) {

    const canvasRef = useRef<HTMLCanvasElement>(null);

    // Alla miniatyrer använder samma referensgeometri och ljus.
    // De genereras inte på nytt när designerns reglage ändras.
    useEffect(() => {
        const ctx = canvasRef.current?.getContext("2d");

        if (!ctx) {
            return;
        }

        const resolution = 96;

        const pixels = generateDiscPixels({
            ...defaultDiscSettings,
            ...preset.material,
            resolution,
        });

        const image = ctx.createImageData(resolution, resolution);
        image.data.set(pixels);
        ctx.putImageData(image, 0, 0);
    }, [preset]);

    return (
        <button
            type="button"
            className="sprite-material-tile"
            aria-pressed={selected}
            onClick={onSelect}
        >
            <canvas ref={canvasRef} width={96} height={96} aria-hidden="true" />
            <span>{preset.name}</span>
        </button>
    );
}

interface PaletteProps {
    readonly material: SpriteMaterialRecipe;
    readonly onSelect: (material: SpriteMaterialRecipe) => void;
}

export default function SpriteMaterialPalette({ material, onSelect }: PaletteProps) {

    const selected = spritePresets.find(preset =>
        matchesMaterial(material, preset.material)
    );

    return (
        <div className="sprite-material-palette">
            <div className="sprite-material-palette__header">
                <span>Material</span>
                <span>{selected?.name ?? "Anpassat"}</span>
            </div>
            <div className="sprite-material-palette__grid">
                {spritePresets.map(preset => (
                    <MaterialTile
                        key={preset.id}
                        preset={preset}
                        selected={selected?.id === preset.id}
                        onSelect={() => onSelect(preset.material)}
                    />
                ))}
            </div>
        </div>
    );
}
