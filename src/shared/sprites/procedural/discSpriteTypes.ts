// Materialrecept använder redigerbara hex-färger.
// Generatorn översätter receptet till SurfaceMaterial.
export interface SpriteMaterialRecipe {
    readonly baseColor: string;
    readonly ambient: number;
    readonly diffuse: number;
    readonly specular: number;
    readonly shininess: number;
}

export interface DiscGeometry {
    readonly borderWidth: number;
    readonly curvature: number;
}

export interface SpriteLightingSettings {
    readonly lightAngle: number;
    readonly lightElevation: number;
}

export interface SpriteImageSettings {
    readonly resolution: number;
    readonly opacity: number;
}

// Behåll det platta kontraktet för befintliga anrop.
export interface DiscSpriteSettings extends
    SpriteMaterialRecipe,
    DiscGeometry,
    SpriteLightingSettings,
    SpriteImageSettings {

    readonly borderColor: string;
}

export const defaultDiscSettings: DiscSpriteSettings = {
    resolution: 256,
    baseColor: "#344b60",
    borderColor: "#c9a35e",
    borderWidth: 0.055,
    curvature: 0.53,
    ambient: 0.25,
    diffuse: 0.75,
    specular: 0.08,
    shininess: 24,
    lightAngle: 135,
    lightElevation: 50,
    opacity: 1,
};
