import { normalizeVec3, type Vec3 } from "../../math/vec3";

// Normal till ett elliptiskt tvärsnitt roterat kring z-axeln.
// curvature är förhållandet mellan höjd och halva kantbredden.
export function rimNormal(
    x: number,
    y: number,
    r: number,
    inner: number,
    curvature: number
): Vec3 {

    const a = (1 - inner) / 2;

    if (a <= 0 || r === 0 || curvature === 0) {
        return { x: 0, y: 0, z: 1 };
    }

    const m = inner + a;

    // Begränsa provpunkten till ringens domän även vid antialiasing.
    const t = Math.max(-1, Math.min(1, (r - m) / a));

    // Radiell enhetsvektor i xy-planet.
    const radialX = x / r;
    const radialY = y / r;

    // Gradientens radiella komponent byter tecken vid mittlinjen.
    const radial = curvature * t;
    const z = Math.sqrt(Math.max(0, 1 - t * t));

    return normalizeVec3({
        x: radial * radialX,
        y: radial * radialY,
        z
    });
}
