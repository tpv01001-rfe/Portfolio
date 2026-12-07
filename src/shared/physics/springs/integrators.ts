import { addVec2, scaleVec2 } from "../../math/vec2";
import type { SpringNode } from "./springTypes";

export function integrateEuler(node: SpringNode, dt: number): void {
    if (node.fixed) {
        return;
    }

    // Semi-implicit Euler: uppdatera hastigheten före positionen.
    const acceleration = scaleVec2(node.force, 1 / node.mass);
    node.velocity = addVec2(node.velocity, scaleVec2(acceleration, dt));
    node.position = addVec2(node.position, scaleVec2(node.velocity, dt));
}
