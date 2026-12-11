import type { DiscSpriteSettings, RimSettings } from "../procedural/discSpriteTypes";

// Filkontraktet är separat från designerns React-state.
export interface DiscRecipe {
    readonly format: "sprite-recipe";
    readonly version: 1;
    readonly kind: "disc";
    readonly rimEnabled: boolean;
    readonly settings: DiscSpriteSettings & { readonly rim: RimSettings };
}

function object(value: unknown, path: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error(`${path} måste vara ett objekt.`);
    }
    return value as Record<string, unknown>;
}

function number(value: unknown, path: string, min: number, max: number): number {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
        throw new Error(`${path} måste vara ett tal mellan ${min} och ${max}.`);
    }
    return value;
}

function color(value: unknown, path: string): string {
    if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) {
        throw new Error(`${path} måste vara en färg i formatet #RRGGBB.`);
    }
    return value.toLowerCase();
}

// Bygg ett nytt objekt med endast kända och validerade egenskaper.
// Gränserna motsvarar designerns reglage i etapp 1.2c.1.
export function validateDiscRecipe(value: unknown): DiscRecipe {
    const root = object(value, "Recept");

    if (root.format !== "sprite-recipe" || root.kind !== "disc") {
        throw new Error("Filen är inte ett cirkelspriterecept.");
    }
    if (root.version !== 1) {
        throw new Error("Receptversionen stöds inte.");
    }
    if (typeof root.rimEnabled !== "boolean") {
        throw new Error("rimEnabled måste vara true eller false.");
    }

    const s = object(root.settings, "settings");
    const r = object(s.rim, "settings.rim");
    const resolution = number(s.resolution, "resolution", 32, 1024);

    if (![32, 64, 128, 256, 512, 1024].includes(resolution)) {
        throw new Error("Upplösningen stöds inte av designern.");
    }

    return {
        format: "sprite-recipe",
        version: 1,
        kind: "disc",
        rimEnabled: root.rimEnabled,
        settings: {
            resolution,
            baseColor: color(s.baseColor, "baseColor"),
            borderColor: color(s.borderColor, "borderColor"),
            borderWidth: number(s.borderWidth, "borderWidth", 0, 0.25),
            curvature: number(s.curvature, "curvature", 0, 1),
            opacity: number(s.opacity, "opacity", 0, 1),
            ambient: number(s.ambient, "ambient", 0, 1),
            diffuse: number(s.diffuse, "diffuse", 0, 1),
            specular: number(s.specular, "specular", 0, 1),
            shininess: number(s.shininess, "shininess", 1, 128),
            lightAngle: number(s.lightAngle, "lightAngle", 0, 360),
            lightElevation: number(s.lightElevation, "lightElevation", 0, 90),
            rim: {
                curvature: number(r.curvature, "rim.curvature", 0, 1),
                ambient: number(r.ambient, "rim.ambient", 0, 1),
                diffuse: number(r.diffuse, "rim.diffuse", 0, 1),
                specular: number(r.specular, "rim.specular", 0, 1),
                shininess: number(r.shininess, "rim.shininess", 1, 128),
                specularColor: color(r.specularColor, "rim.specularColor")
            }
        }
    };
}

export function parseDiscRecipe(json: string): DiscRecipe {
    // JSON.parse ger ingen garanti för att innehållet följer vårt kontrakt.
    const value: unknown = JSON.parse(json);
    return validateDiscRecipe(value);
}

export function serializeDiscRecipe(recipe: DiscRecipe): string {
    return JSON.stringify(validateDiscRecipe(recipe), null, 4);
}
