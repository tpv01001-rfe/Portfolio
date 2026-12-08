import type { SpriteMaterialRecipe } from "./discSpriteTypes";

export interface SpriteMaterialPreset {
    readonly id: string;
    readonly name: string;
    readonly material: SpriteMaterialRecipe;
}

// Recepten innehåller endast ytans material, inte geometri eller ljus.
export const spritePresets: readonly SpriteMaterialPreset[] = [
    {
        id: "graphite",
        name: "Graphite",
        material: {
            baseColor: "#344b60",
            ambient: 0.25,
            diffuse: 0.75,
            specular: 0.08,
            shininess: 24,
        },
    },
    {
        id: "ruby",
        name: "Ruby",
        material: {
            baseColor: "#9b293b",
            ambient: 0.25,
            diffuse: 0.75,
            specular: 0.16,
            shininess: 32,
        },
    },
    {
        id: "sapphire",
        name: "Sapphire",
        material: {
            baseColor: "#245d96",
            ambient: 0.25,
            diffuse: 0.75,
            specular: 0.18,
            shininess: 36,
        },
    },
    {
        id: "emerald",
        name: "Emerald",
        material: {
            baseColor: "#28765c",
            ambient: 0.25,
            diffuse: 0.75,
            specular: 0.12,
            shininess: 28,
        },
    },
    {
        id: "steel",
        name: "Steel",
        material: {
            baseColor: "#8799aa",
            ambient: 0.28,
            diffuse: 0.65,
            specular: 0.32,
            shininess: 48,
        },
    },
    {
        id: "brass",
        name: "Brass",
        material: {
            baseColor: "#b98b42",
            ambient: 0.28,
            diffuse: 0.7,
            specular: 0.28,
            shininess: 40,
        },
    },
];

// Jämför bara de egenskaper som ett materialrecept styr.
export function matchesMaterial(
    a: SpriteMaterialRecipe,
    b: SpriteMaterialRecipe
): boolean {

    return a.baseColor.toLowerCase() === b.baseColor.toLowerCase()
        && a.ambient === b.ambient
        && a.diffuse === b.diffuse
        && a.specular === b.specular
        && a.shininess === b.shininess;
}
