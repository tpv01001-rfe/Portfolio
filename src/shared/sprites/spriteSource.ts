import type { Sprite } from "./spriteTypes";

// Skapar en bildresurs utan att lägga till ett synligt DOM-element.
export function createSprite(
    width: number,
    height: number,
    paint: (ctx: CanvasRenderingContext2D) => void
): Sprite {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");

    if (!ctx) {
        throw new Error("Canvas 2D är inte tillgänglig.");
    }

    paint(ctx);

    return { source: canvas, width, height };
}

// Läser en lokal bild. Objekt-URL frigörs även vid fel.
export async function loadSprite(file: File): Promise<Sprite> {
    const url = URL.createObjectURL(file);

    try {
        const image = new Image();
        image.src = url;
        await image.decode();

        return {
            source: image,
            width: image.naturalWidth,
            height: image.naturalHeight,
        };
    } finally {
        URL.revokeObjectURL(url);
    }
}
