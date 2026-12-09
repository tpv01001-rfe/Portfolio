import { createSprite } from "../spriteSource";
import type { Sprite } from "../spriteTypes";
import type { DiscSpriteSettings } from "./discSpriteTypes";
import {
    prepareOrthographicLighting,
    calculateOrthographicBlinnPhongColor,
    type LinearRGB,
    type SurfaceMaterial
} from "../../lighting/blinnPhongColor";
import { rimNormal } from "./rimNormal";
import { createLight, surfaceNormal } from "./spriteLighting";

function rgb(hex: string): LinearRGB {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) {
        throw new Error("Färgen måste anges som #RRGGBB.");
    }

    return {
        r: parseInt(hex.slice(1, 3), 16) / 255,
        g: parseInt(hex.slice(3, 5), 16) / 255,
        b: parseInt(hex.slice(5, 7), 16) / 255
    };
}

function blend(faceColor: number, borderColor: number, faceWeight: number): number {
    const face = Math.min(1, faceColor);
    const border = Math.min(1, borderColor);

    return 255 * (faceWeight * face + (1 - faceWeight) * border);
}

// Ren pixelberäkning: ingen React- eller DOM-koppling.
export function generateDiscPixels(settings: DiscSpriteSettings): Uint8ClampedArray {
    const s = settings;
    const n = s.resolution;
    const fractions = [s.borderWidth, s.curvature, s.ambient,
        s.diffuse, s.specular, s.opacity];

    if (!Number.isInteger(n) || n < 32 || n > 1024 ||
        fractions.some(v => !Number.isFinite(v) || v < 0 || v > 1) ||
        s.borderWidth > 0.4 || !Number.isFinite(s.shininess) ||
        s.shininess < 1 || s.shininess > 128 ||
        !Number.isFinite(s.lightAngle) || !Number.isFinite(s.lightElevation) ||
        s.lightElevation < 0 || s.lightElevation > 90) {
        throw new Error("Ogiltiga spriteparametrar.");
    }

    const rim = s.rim;

    if (rim && (
        [rim.curvature, rim.ambient, rim.diffuse, rim.specular]
            .some(v => !Number.isFinite(v) || v < 0 || v > 1) ||
        !Number.isFinite(rim.shininess) ||
        rim.shininess < 1 || rim.shininess > 128
    )) {
        throw new Error("Ogiltiga kantparametrar.");
    }

    const base = rgb(s.baseColor);
    const border = rgb(s.borderColor);
    // Behåll tidigare sRGB-utseende. RGB-värdena används här
    // som numeriska koefficienter, inte som fysikaliskt linjära färger.
    const white = { r: 1, g: 1, b: 1 };
    // Samma materialtyp som i 3D-renderaren.
    const material: SurfaceMaterial = {
        color: base,
        specularColor: white,
        ambient: s.ambient,
        diffuse: s.diffuse,
        specular: s.specular,
        shininess: s.shininess
    };

    const prepared = prepareOrthographicLighting(
        {
            direction: createLight(s.lightAngle, s.lightElevation),
            color: white,
            ambientColor: white
        },
        material,
        { x: 0, y: 0, z: 1 }
    );

    // Samma ljusriktning och betraktare, men ett separat kantmaterial.
    // Förbered färgkoefficienterna en gång, inte för varje pixel.
    const preparedRim = rim && s.borderWidth > 0
        ? prepareOrthographicLighting(
            {
                direction: createLight(s.lightAngle, s.lightElevation),
                color: white,
                ambientColor: white
            },
            {
                color: border,
                specularColor: rgb(rim.specularColor),
                ambient: rim.ambient,
                diffuse: rim.diffuse,
                specular: rim.specular,
                shininess: rim.shininess
            },
            { x: 0, y: 0, z: 1 }
        )
        : undefined;

    // Fyra färgkomponenter per pixel: R, G, B och A.
    // Bufferten är initialt nollfylld (transparent svart).
    const pixels = new Uint8ClampedArray(n * n * 4);

    // Cirkelns radie i pixlar. Faktorn 0.46 lämnar
    // en transparent marginal på 4 % av bildbredden per sida.
    const radius = n * 0.46;

    // Den inre ytans radie i normaliserade koordinater.
    // Ytterradien är 1 och kantbredden anges som en andel av den.
    const inner = 1 - s.borderWidth;

    for (let row = 0; row < n; row++) {
        for (let col = 0; col < n; col++) {
            // Transformera pixelcentrum till cirkelns koordinatsystem.
            // +0.5 placerar provpunkten mitt i pixeln.
            // n / 2 flyttar origo till bildens centrum.
            // Division med radius gör ytterradien lika med 1.
            const x = (col + 0.5 - n / 2) / radius;

            // Invertera även y-axeln: bildens rader ökar nedåt,
            // medan cirkelns matematiska y-axel pekar uppåt.
            const y = (n / 2 - row - 0.5) / radius;

            // Radiellt avstånd från origo: r = sqrt(x² + y²).
            // r = 0 i centrum, r = 1 vid ytterkanten.
            // Till skillnad från radius varierar r för varje pixel.
            const r = Math.hypot(x, y);

            // Antialiasing: (1 - r) * radius är det signerade
            // avståndet till ytterkanten i pixlar (positivt inåt).
            // +0.5 centrerar övergången kring kanten.
            // Begränsa täckningen till [0, 1]. Detta är en approximation.
            const coverage = Math.max(0, Math.min(1, (1 - r) * radius + 0.5));
            if (coverage === 0) {
                continue;
            }

            // Motsvarande mjuka övergång vid den inre radien.
            // face = 1 ger ytans färg, face = 0 ger kantens färg.
            // Mellanliggande värden blandar de båda färgerna.
            const face = s.borderWidth === 0 ? 1 :
                Math.max(0, Math.min(1, (inner - r) * radius + 0.5));

            // Beräkna ytans normal och ljus endast där ytan bidrar.
            let shaded = border;

            if (face > 0) {

                // Skala till enhetscirkeln och projicera provpunkter
                // utanför den inre cirkeln tillbaka till dess rand.
                const divisor = Math.max(inner, r);
                const normal = surfaceNormal(
                    x / divisor,
                    y / divisor,
                    s.curvature
                );

                shaded = calculateOrthographicBlinnPhongColor(normal, prepared);
            }

            // Ringens normal är oberoende av halvellipsoidens normal.
            // Vid den inre övergången kan båda materialen bidra.
            let shadedRim = border;

            if (face < 1 && rim && preparedRim) {
                const normal = rimNormal(x, y, r, inner, rim.curvature);
                shadedRim = calculateOrthographicBlinnPhongColor(normal, preparedRim);
            }

            // Omvandla rad och kolumn till ett linjärt RGBA-index.
            const index = (row * n + col) * 4;

            pixels[index] = blend(shaded.r, shadedRim.r, face);
            pixels[index + 1] = blend(shaded.g, shadedRim.g, face);
            pixels[index + 2] = blend(shaded.b, shadedRim.b, face);

            // Alfa kombinerar ytterkantens täckning med global opacitet.
            pixels[index + 3] = 255 * coverage * s.opacity;
        }
    }

    return pixels;
}

export function createDiscSprite(settings: DiscSpriteSettings): Sprite {
    const pixels = generateDiscPixels(settings);
    const n = settings.resolution;

    return createSprite(n, n, ctx => {
        const image = ctx.createImageData(n, n);
        image.data.set(pixels);
        ctx.putImageData(image, 0, 0);
    });
}
