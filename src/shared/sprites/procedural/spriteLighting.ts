import { normalizeVec3, type Vec3 } from "../../math/vec3";

// Vinklar anges i grader. Ljuset pekar från ytan mot ljuskällan.
export function createLight(angle: number, elevation: number): Vec3 {
    const azimuth = angle * Math.PI / 180;
    const height = elevation * Math.PI / 180;

    return {
        x: Math.cos(azimuth) * Math.cos(height),
        y: Math.sin(azimuth) * Math.cos(height),
        z: Math.sin(height)
    };
}

export function surfaceNormal(
    x: number,
    y: number,
    h: number
): Vec3 {

    // h = 0 beskriver en plan cirkelskiva.
    // Samtliga normaler pekar då längs positiva z-axeln.
    if (h === 0) {
        return { x: 0, y: 0, z: 1 };
    }


    // Halvellipsoidens implicita ekvation: F(x, y, z) = x² + y² + z²/h² - 1 = 0
    // Gradientens riktning är vinkelrät mot ytan:
    //    grad F = (2x, 2y, 2z/h²)


    // Höjden på motsvarande enhetssfär.
    // Ellipsoidens faktiska höjd är h * sphereZ.
    // Math.max skyddar mot negativa avrundningsfel under kvadratroten.
    const sphereZ = Math.sqrt(
        Math.max(0, 1 - x * x - y * y)
    );


    // Substituera z = h * sphereZ i gradienten.
    // Efter förenkling och gemensam skalning:
    //   normal = (h*x, h*y, sphereZ)
    const normal: Vec3 = {
        x: h * x,
        y: h * y,
        z: sphereZ
    };

    // Blinn–Phong förutsätter en enhetsnormal.
    return normalizeVec3(normal);
}
