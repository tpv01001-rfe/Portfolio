import type { Sprite } from "../spriteTypes";
import type { SpriteImageExportOptions } from "./spriteExportTypes";

// Exporterar en bildresurs utan beroenden till React eller spritegeneratorn.
export async function exportSpriteImage(
    sprite: Sprite,
    options: SpriteImageExportOptions
): Promise<Blob> {

    const { width, height, source } = sprite;
    const { format, quality } = options;

    if (!Number.isInteger(width) || width <= 0 ||
        !Number.isInteger(height) || height <= 0) {
        throw new Error("Bildens mått är ogiltiga.");
    }

    if (format !== "png" && format !== "webp") {
        throw new Error("Bildformatet stöds inte.");
    }

    if (!Number.isFinite(quality) || quality < 0 || quality > 1) {
        throw new Error("Kvaliteten måste ligga mellan 0 och 1.");
    }

    // Återanvänd en befintlig canvas när dess pixelmått stämmer.
    // Då undviker vi en extra kopiering av bildens alfakanal och färger.
    let canvas: HTMLCanvasElement;

    if (source instanceof HTMLCanvasElement &&
        source.width === width && source.height === height) {

        canvas = source;

    } else {

        canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext("2d");

        if (!context) {
            throw new Error("Canvas 2D är inte tillgänglig.");
        }

        // En ny canvas är transparent. Ingen bakgrund målas här.
        context.drawImage(source, 0, 0, width, height);
    }

    const mimeType = `image/${format}`;

    // Gör om Canvas API:s callback till ett Promise.
    return new Promise<Blob>((resolve, reject) => {

        canvas.toBlob(blob => {

            if (!blob) {
                reject(new Error("Bildexporten misslyckades."));
                return;
            }

            // Webbläsaren kan annars tyst falla tillbaka till PNG.
            if (blob.type !== mimeType) {
                reject(new Error(`Webbläsaren stöder inte export till ${format}.`));
                return;
            }

            resolve(blob);

        }, mimeType, format === "webp" ? quality : undefined);
    });
}

// Filnamnet får inte innehålla sökvägar eller otillåtna Windows-tecken.
export function spriteImageFileName(name: string, format: "png" | "webp"): string {

    const base = name.trim()
        .replace(/\.(png|webp)$/i, "")
        .replace(/[<>:"/\\|?*\x00-\x1f]/g, "-")
        .replace(/[. ]+$/g, "");

    const safeBase = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(base)
        ? `sprite-${base}`
        : base || "sprite";

    return `${safeBase}.${format}`;
}

// Objekt-URL används bara för att starta webbläsarens nedladdning.
export function downloadSpriteImage(blob: Blob, fileName: string): void {

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    try {
        anchor.href = url;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
    } finally {
        anchor.remove();

        // Ge webbläsaren tid att ta över resursen innan URL:en frigörs.
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}
