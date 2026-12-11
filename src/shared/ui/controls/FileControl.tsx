import { useId, useState } from "react";

import "./PickerControls.css";


type FileControlVariant = "field" | "toolbar";


interface FileControlProps {
    readonly label: string;
    readonly accept?: string;
    readonly disabled?: boolean;
    readonly variant?: FileControlVariant;
    readonly onSelect:
        (file: File) => void | Promise<void>;
}


export default function FileControl({
    label,
    accept,
    disabled,
    variant = "field",
    onSelect

}: FileControlProps) {
    const id = useId();
    const [fileName, setFileName] = useState("");
    const isToolbar = variant === "toolbar";

    return (

        <div className={`picker-file picker-file--${variant}`}>
            {/* Separat etikett endast i formulärläget. */}
            {!isToolbar && (
                <label htmlFor={id}>
                    {label}
                </label>
            )}
            <div className="picker-file__surface">
                <span
                    className="picker-file__button"
                    aria-hidden="true"
                >
                    {isToolbar ? label : "Välj fil"}
                </span>
                {/* Filnamnet visas endast i formulärläget. */}
                {!isToolbar && (
                    <span
                        id={`${id}-name`}
                        className="picker-file__name"
                        title={fileName}
                    >
                        {fileName || "Ingen fil vald"}
                    </span>
                )}

                <input
                    id={id}
                    type="file"
                    accept={accept}
                    disabled={disabled}
                    aria-label={isToolbar ? label : undefined}
                    aria-describedby={
                        isToolbar ? undefined : `${id}-name`
                    }
                    title={fileName || label}
                    onChange={event => {
                        const input = event.currentTarget;
                        const file = input.files?.[0];
                        // Tillåt att samma fil väljs igen.
                        input.value = "";
                        if (file) {
                            setFileName(file.name);
                            void onSelect(file);
                        }
                    }}
                />
            </div>
        </div>
    );
}