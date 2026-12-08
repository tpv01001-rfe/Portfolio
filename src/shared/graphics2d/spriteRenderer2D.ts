import type { Canvas2DRenderContext } from "./canvas2DTypes";
import type { SpriteInstance2D } from "../sprites/spriteTypes";

export function drawSprite(
    context: Canvas2DRenderContext,
    instance: SpriteInstance2D
): void {
    const { ctx, viewport } = context;
    const { sprite, position, width, sizeMode, opacity } = instance;

    const height = width * sprite.height / sprite.width;
    const scale = sizeMode === "screen" ? 1 / viewport.scale : 1;

    ctx.save();

    try {
        // Placera bildens centrum i världskoordinater.
        ctx.translate(position.x, position.y);

        // Bildens Y-axel pekar nedåt. Upphäv världens Y-invertering.
        // I screen-läge upphävs även zoomskalningen.
        ctx.scale(scale, -scale);
        ctx.globalAlpha *= Math.max(0, Math.min(1, opacity));

        ctx.drawImage(
            sprite.source,
            -width / 2,
            -height / 2,
            width,
            height
        );
    } finally {
        ctx.restore();
    }
}
