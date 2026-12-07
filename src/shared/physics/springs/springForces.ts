import { addVec2, scaleVec2, subtractVec2 } from "../../math/vec2";
import type { SpringNode, SpringSettings } from "./springTypes";

export function applyLocalForces(
    node: SpringNode,
    settings: SpringSettings
): void {
    // Återställande kraft mot nodens ideala position.
    const displacement = subtractVec2(node.restPosition, node.position);
    const restoring = scaleVec2(displacement, settings.restoring);
    const damping = scaleVec2(node.velocity, -settings.damping);

    node.force = addVec2(restoring, damping);
}

export function applySpringForce(
    a: SpringNode,
    b: SpringNode,
    stiffness: number
): void {
    // Skillnaden mellan aktuell och ideal relativ position.
    const current = subtractVec2(b.position, a.position);
    const rest = subtractVec2(b.restPosition, a.restPosition);
    const error = subtractVec2(current, rest);
    const force = scaleVec2(error, stiffness);

    // Newtons tredje lag: lika stora, motriktade krafter.
    a.force = addVec2(a.force, force);
    b.force = subtractVec2(b.force, force);
}
