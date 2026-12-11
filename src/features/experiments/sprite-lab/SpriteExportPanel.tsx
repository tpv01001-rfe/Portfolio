import { useState } from "react";

import type { Sprite } from "../../../shared/sprites/spriteTypes";
import type { SpriteImageFormat } from "../../../shared/sprites/export/spriteExportTypes";
import {
    exportSpriteImage,
    downloadSpriteImage,
    spriteImageFileName
} from "../../../shared/sprites/export/spriteImageExport";

import SliderControl from "../../../shared/ui/controls/SliderControl";
import "./SpriteExportPanel.css";
import ButtonControl from "../../../shared/ui/controls/ButtonControl";
import {
    SelectControl,
    type SelectOption
} from "../../../shared/ui/controls/SelectControl";

interface SpriteExportPanelProps {
    // Designern bestämmer hur bilden skapas. Panelen känner inte till geometrin.
    readonly createExportSprite: (resolution: number) => Sprite;
}

interface ExportResult {
    readonly fileName: string;
    readonly bytes: number;
    readonly resolution: number;
}

export default function SpriteExportPanel({
    createExportSprite
}: SpriteExportPanelProps) {

    const [format, setFormat] = useState<SpriteImageFormat>("png");
    const [resolution, setResolution] = useState(512);
    const [quality, setQuality] = useState(0.95);
    const [fileName, setFileName] = useState("sprite");

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState<ExportResult | null>(null);

    async function handleExport() {

        if (busy) return;

        setBusy(true);
        setError("");
        setResult(null);

        try {
            // En ny rendering, inte en uppskalning av förhandsvisningen.
            const sprite = createExportSprite(resolution);

            const blob = await exportSpriteImage(sprite, {
                format,
                quality
            });

            const name = spriteImageFileName(fileName, format);

            downloadSpriteImage(blob, name);

            // Blob.size anger den verkliga komprimerade storleken i byte.
            setResult({ fileName: name, bytes: blob.size, resolution });

        } catch (cause) {

            setError(cause instanceof Error ? cause.message : "Exporten misslyckades.");

        } finally {

            setBusy(false);
        }
    }

    const formatOptions: SelectOption<SpriteImageFormat>[] = [
        { value: "png", label: "PNG" },
        { value: "webp", label: "WebP" }
    ];

    const resolutionOptions: SelectOption<number>[] =
        [128, 256, 512, 1024].map(size => ({
            value: size,
            label: `${size} × ${size}`
        }));

    return (
        <fieldset className="sprite-export" disabled={busy}>
            <legend>Bildexport</legend>

            <SelectControl
                label="Bildformat"
                value={format}
                options={formatOptions}
                onChange={setFormat}
            />

            <SelectControl
                label="Exportupplösning"
                value={resolution}
                options={resolutionOptions}
                onChange={setResolution}
            />

            {format === "webp" ? (
                <>
                    <SliderControl label="Kvalitet" min={0.1} max={1}
                        step={0.01} value={quality} onChange={setQuality} />
                    <small>1 innebär inte garanterat förlustfri WebP.</small>
                </>
            ) : (
                <small>Förlustfri komprimering.</small>
            )}

            <label className="sprite-export__filename">
                Filnamn
                <input type="text" value={fileName} maxLength={120}
                    onChange={event => setFileName(event.currentTarget.value)} />
            </label>

            <small>{resolution * resolution * 4 / 1024} KiB rå RGBA-data.</small>

            <ButtonControl
                onClick={handleExport}
                disabled={busy}
            >
                {busy ? "Exporterar…" : `Exportera ${format.toUpperCase()}`}
            </ButtonControl>

            <div className="sprite-export__status" aria-live="polite">
                {error && <p role="alert">{error}</p>}
                {result && (
                    <div>
                        <strong>Senaste export</strong>
                        <p>{result.fileName}</p>
                        <p>{result.resolution} × {result.resolution} px · {(result.bytes / 1024).toFixed(2)} KiB</p>
                        <small>{result.bytes.toLocaleString("sv-SE")} byte. Nedladdning begärd.</small>
                    </div>
                )}
            </div>
        </fieldset>
    );
}
