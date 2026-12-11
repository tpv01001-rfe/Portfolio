import { useMemo, useState } from "react";
import { Canvas2D } from "../../../shared/graphics2d/Canvas2D";
import type { Canvas2DRenderContext } from "../../../shared/graphics2d/canvas2DTypes";
import type { Viewport2D } from "../../../shared/graphics2d/viewport2D";
import { drawSprite } from "../../../shared/graphics2d/spriteRenderer2D";
import { createDiscSprite } from "../../../shared/sprites/procedural/discSpriteGenerator";
import { defaultDiscSettings, defaultRimSettings } from "../../../shared/sprites/procedural/discSpriteTypes";
import type { DiscSpriteSettings, RimSettings } from "../../../shared/sprites/procedural/discSpriteTypes";
import SliderControl from "../../../shared/ui/controls/SliderControl";
import ButtonControl from "../../../shared/ui/controls/ButtonControl";
import SpriteMaterialPalette from "./SpriteMaterialPalette";
import SpriteExportPanel from "./SpriteExportPanel";
import ColorControl from "../../../shared/ui/controls/ColorControl";
import SpriteTypeScriptPanel from "./SpriteTypeScriptPanel";
import SpriteRecipePanel from "./SpriteRecipePanel";
import type { DiscRecipe } from "../../../shared/sprites/recipes/discRecipe";
import "./SpriteDesigner.css";
import CheckboxControl from "../../../shared/ui/controls/CheckboxControl";
import { SelectControl } from "../../../shared/ui/controls/SelectControl";

const initialView: Viewport2D = { center: { x: 0, y: 0 }, scale: 45 };

type NumericKey = Exclude<keyof DiscSpriteSettings, "baseColor" | "borderColor" | "rim">;

export default function SpriteDesigner() {
    const [settings, setSettings] = useState<DiscSpriteSettings>({ ...defaultDiscSettings, rim: defaultRimSettings });
    const [viewport, setViewport] = useState(initialView);
    const [background, setBackground] = useState("checker");

    // Bilden genereras endast när materialets parametrar ändras.


    function update<K extends keyof DiscSpriteSettings>(key: K, value: DiscSpriteSettings[K]) {
        setSettings(previous => ({ ...previous, [key]: value }));
    }

    // Gemensam konstruktion av numeriska reglage.
    function slider(
        key: NumericKey,
        label: string,
        min: number,
        max: number,
        step: number
    ) {
        return (
            <SliderControl
                key={key}
                label={label}
                min={min}
                max={max}
                step={step}
                value={settings[key]}
                onChange={value => update(key, value)}
            />
        );
    }

    // Kantens inställningar hålls åtskilda från ytans materialrecept.
    const [rimEnabled, setRimEnabled] = useState(true);
    const rim = settings.rim ?? defaultRimSettings;

    const sprite = useMemo(() => createDiscSprite({
        ...settings,
        rim: rimEnabled ? settings.rim : undefined
    }), [settings, rimEnabled]);

    function updateRim<K extends keyof RimSettings>(key: K, value: RimSettings[K]) {
        setSettings(previous => ({
            ...previous,
            rim: { ...(previous.rim ?? defaultRimSettings), [key]: value }
        }));
    }

    function rimSlider(key: Exclude<keyof RimSettings, "specularColor">,
        label: string, min: number, max: number, step: number) {
        return (
            <SliderControl
                key={key}
                label={label}
                min={min}
                max={max}
                step={step}
                value={rim[key]}
                onChange={value => updateRim(key, value)}
            />
        );
    }

    // Exporten använder samma material och geometri som förhandsvisningen.
    // Endast upplösningen ändras. Designerns state lämnas orört.
    function createExportSprite(resolution: number) {

        return createDiscSprite({
            ...settings,
            resolution,
            rim: rimEnabled ? settings.rim : undefined
        });
    }

    // Spara även den avstängda kantens material så att det kan redigeras igen.
    function createRecipe(): DiscRecipe {
        return {
            format: "sprite-recipe",
            version: 1,
            kind: "disc",
            rimEnabled,
            settings: { ...settings, rim }
        };
    }

    function importRecipe(recipe: DiscRecipe) {
        setSettings(recipe.settings);
        setRimEnabled(recipe.rimEnabled);
    }

    function render(context: Canvas2DRenderContext) {
        drawSprite(context, {
            sprite,
            position: { x: 0, y: 0 },
            width: Math.min(context.size.width, context.size.height) * 0.82,
            sizeMode: "screen",
            opacity: 1,
        });
    }

    const resolutionOptions = [32, 64, 128, 256, 512, 1024].map(n => ({
        value: n,
        label: `${n} × ${n}`
    }));

    return (
        <section className="sprite-designer">
            <div className="sprite-designer__preview">
                <div className="sprite-lab__actions">
                    <ButtonControl onClick={() => {
                        setSettings({ ...defaultDiscSettings, rim: defaultRimSettings });
                        setRimEnabled(true);
                    }}>
                        Återställ allt
                    </ButtonControl>
                    <ButtonControl onClick={() => setViewport(initialView)}>
                        Centrera
                    </ButtonControl>
                    <label>
                        Bakgrund
                        <select
                            value={background}
                            onChange={e => setBackground(e.currentTarget.value)}
                        >
                            <option value="checker">Transparens</option>
                            <option value="dark">Mörk</option>
                            <option value="light">Ljus</option>
                        </select>
                    </label>
                </div>
                <div className="sprite-designer__stage" data-background={background}>
                    <Canvas2D
                        viewport={viewport}
                        onViewportChange={setViewport}
                        render={render}
                        style={{ width: "100%", height: "100%" }}
                    />
                </div>
                <SpriteMaterialPalette
                    material={settings}
                    onSelect={material => {
                        // Byt bara materialet. Övriga inställningar bevaras.
                        setSettings(previous => ({ ...previous, ...material }));
                    }}
                />
                <p>Bildresurs: {settings.resolution} × {settings.resolution} px. Bakgrunden ingår inte i bilden.</p>
            </div>
            <div className="sprite-designer__settings">
                <fieldset>
                    <legend>Geometri och färger</legend>
                    <div className="sprite-designer__colors">
                        <ColorControl
                            label="Grundfärg"
                            value={settings.baseColor}
                            onChange={value => update("baseColor", value)}
                        />
                        <ColorControl
                            label="Kantfärg"
                            value={settings.borderColor}
                            onChange={value => update("borderColor", value)}
                        />
                    </div>
                    {slider("borderWidth", "Kantbredd (andel av radien)", 0, 0.25, 0.005)}
                    {slider("curvature", "Välvning", 0, 1, 0.01)}
                    {slider("opacity", "Opacitet", 0, 1, 0.01)}
                </fieldset>
                <fieldset>
                    <legend>Ljussättning</legend>
                    {slider("lightAngle", "Ljusriktning (grader)", 0, 360, 1)}
                    {slider("lightElevation", "Ljushöjd (grader)", 0, 90, 1)}
                </fieldset>
                <fieldset>
                    <legend>Materialets ljusrespons</legend>
                    {slider("ambient", "Ambient", 0, 1, 0.01)}
                    {slider("diffuse", "Diffus", 0, 1, 0.01)}
                    {slider("specular", "Spekulär", 0, 1, 0.01)}
                    {slider("shininess", "Shininess", 1, 128, 1)}
                </fieldset>
                <fieldset>
                    <legend>Kantens geometri och material</legend>
                    <CheckboxControl
                        label="Ljussatt kant"
                        checked={rimEnabled}
                        onChange={setRimEnabled}
                    />
                    {rimEnabled && <>
                        {rimSlider("curvature", "Kantens välvning", 0, 1, 0.01)}
                        {rimSlider("ambient", "Ambient", 0, 1, 0.01)}
                        {rimSlider("diffuse", "Diffus", 0, 1, 0.01)}
                        {rimSlider("specular", "Spekulär", 0, 1, 0.01)}
                        {rimSlider("shininess", "Shininess", 1, 128, 1)}
                        <ColorControl
                            label="Spekulär färg"
                            value={rim.specularColor}
                            onChange={value => updateRim("specularColor", value)}
                        />
                    </>}
                </fieldset>
                <fieldset>
                    <legend>Bildresurs</legend>
                    <SelectControl
                        label="Upplösning"
                        value={settings.resolution}
                        options={resolutionOptions}
                        onChange={value => update("resolution", value)}
                    />
                </fieldset>

                <SpriteExportPanel createExportSprite={createExportSprite} />
                <SpriteRecipePanel createRecipe={createRecipe} onImport={importRecipe} />
                <SpriteTypeScriptPanel createRecipe={createRecipe} />
            </div>
        </section>
    );
}
