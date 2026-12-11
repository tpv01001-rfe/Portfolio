import { useState } from "react";
import type { DiscRecipe } from "../../../shared/sprites/recipes/discRecipe";
import { createDiscTypeScript } from "../../../shared/sprites/recipes/discTypeScriptExport";
import { downloadSpriteImage } from "../../../shared/sprites/export/spriteImageExport";
import "./SpriteTypeScriptPanel.css";
import "./SpriteExportPanel.css";
import ButtonControl from "../../../shared/ui/controls/ButtonControl";

interface SpriteTypeScriptPanelProps {
    readonly createRecipe: () => DiscRecipe;
}

export default function SpriteTypeScriptPanel({ createRecipe }: SpriteTypeScriptPanelProps) {
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const code = createDiscTypeScript(createRecipe());

    async function copyCode() {
        setBusy(true);
        setError("");
        setMessage("");

        try {
            await navigator.clipboard.writeText(code);
            setMessage("Koden har kopierats.");
        } catch {
            setError("Kunde inte kopiera. Markera koden manuellt eller spara filen.");
        } finally {
            setBusy(false);
        }
    }

    function saveCode() {
        setError("");
        setMessage("");

        try {
            const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
            downloadSpriteImage(blob, "discSettings.ts");
            setMessage("TypeScript-fil skapad.");
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Exporten misslyckades.");
        }
    }

    return (
        <fieldset className="sprite-export">
            <legend>TypeScript-recept</legend>
            <small>Återanvänd spriten direkt i ett annat experiment.</small>
            <details className="sprite-ts-preview">
                <summary>Visa genererad kod</summary>
                <pre><code>{code}</code></pre>
            </details>
            <div className="sprite-ts-actions">
                <div className="sprite-ts-actions">
                    <ButtonControl
                        disabled={busy}
                        onClick={copyCode}
                    >
                        Kopiera kod
                    </ButtonControl>
                    <ButtonControl
                        disabled={busy}
                        onClick={saveCode}
                    >
                        Spara .ts
                    </ButtonControl>
                </div>
            </div>
            <div className="sprite-export__status" aria-live="polite">
                {message && <p>{message}</p>}
                {error && <p role="alert">{error}</p>}
            </div>
        </fieldset>
    );
}
