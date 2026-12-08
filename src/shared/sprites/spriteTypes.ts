import type { Point2 } from "../math/point";

// En återanvändbar bildresurs. Måtten är bildens logiska proportioner.
export interface Sprite {
    readonly source: CanvasImageSource;
    readonly width: number;
    readonly height: number;
}

// En instans placerad i världskoordinater.
export interface SpriteInstance2D {
    readonly sprite: Sprite;
    readonly position: Point2;
    readonly width: number;
    readonly sizeMode: "world" | "screen";
    readonly opacity: number;
}
