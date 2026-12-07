import type { Point2 } from "../../math/point";
import type { Vec2 } from "../../math/vec2";

export interface SpringNode {
    readonly id: string;
    readonly mass: number;
    position: Point2;
    restPosition: Point2;
    velocity: Vec2;
    force: Vec2;
    fixed: boolean;
}

export interface SpringEdge {
    readonly a: string;
    readonly b: string;
}

export interface SpringSettings {
    stiffness: number;
    damping: number;
    restoring: number;
}
