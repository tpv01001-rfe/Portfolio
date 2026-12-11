import { validateDiscRecipe, type DiscRecipe } from "./discRecipe";

// Exportera generatorns effektiva parametrar, inte designerns UI-state.
export function createDiscTypeScript(recipe: DiscRecipe): string {
    const valid = validateDiscRecipe(recipe);
    const { rim, ...surface } = valid.settings;

    // En utelämnad rim betyder att kanten inte ljussätts.
    const settings = valid.rimEnabled ? { ...surface, rim } : surface;
    const literal = JSON.stringify(settings, null, 4);

    return [
        "// Genererat av Sprite Lab.",
        "// Anpassa importsökvägen till filens placering i projektet.",
        'import type { DiscSpriteSettings } from "../procedural/discSpriteTypes";',
        "",
        `export const discSettings = ${literal} satisfies DiscSpriteSettings;`,
        ""
    ].join("\n");
}
