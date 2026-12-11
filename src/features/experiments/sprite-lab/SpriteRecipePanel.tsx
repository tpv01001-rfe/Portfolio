import { useState } from "react";
import FileControl from "../../../shared/ui/controls/FileControl";
import { parseDiscRecipe, serializeDiscRecipe } from "../../../shared/sprites/recipes/discRecipe";
import type { DiscRecipe } from "../../../shared/sprites/recipes/discRecipe";
import { downloadSpriteImage } from "../../../shared/sprites/export/spriteImageExport";
import "./SpriteExportPanel.css";
import ButtonControl from "../../../shared/ui/controls/ButtonControl";

interface SpriteRecipePanelProps {
    readonly createRecipe: () => DiscRecipe;
    readonly onImport: (recipe: DiscRecipe) => void;
}

export default function SpriteRecipePanel({ createRecipe, onImport }: SpriteRecipePanelProps) {
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    function saveRecipe() {
        setError("");
        setMessage("");

        try {
            const json = serializeDiscRecipe(createRecipe());
            const blob = new Blob([json], { type: "application/json" });

            // Samma nedladdningsmekanism som för bilder.
            downloadSpriteImage(blob, "disc.sprite.json");
            setMessage(`Recept skapat: ${blob.size} byte.`);
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Exporten misslyckades.");
        }
    }

    async function loadRecipe(file: File) {

        setBusy(true);
        setError("");
        setMessage("");

        try {
            if (file.size > 64 * 1024) {
                throw new Error("Receptfilen får vara högst 64 KiB.");
            }

            const json = await file.text();
            const recipe = parseDiscRecipe(json);

            // Ändra inte designern förrän hela receptet har validerats.
            onImport(recipe);
            setMessage(`Recept importerat: ${file.name}`);
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Importen misslyckades.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <fieldset className="sprite-export">
            <legend>JSON-recept</legend>
            <small>Spara eller återställ spritens redigerbara parametrar.</small>
            <ButtonControl
                disabled={busy}
                onClick={saveRecipe}
            >
                Exportera recept
            </ButtonControl>
            <FileControl
                label="Importera recept"
                accept=".json,application/json"
                disabled={busy}
                onSelect={loadRecipe}
            />
            <div className="sprite-export__status" aria-live="polite">
                {message && <p>{message}</p>}
                {error && <p role="alert">{error}</p>}
            </div>
        </fieldset>
    );
}
