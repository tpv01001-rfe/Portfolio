import { useId } from "react";
import "./PickerControls.css";

interface ColorControlProps {
    readonly label: string;
    readonly value: string;
    readonly onChange: (value: string) => void;
    readonly disabled?: boolean;
}

export default function ColorControl({
    label, value, onChange, disabled
}: ColorControlProps) {
    const id = useId();

    return (
        <div className="picker-color">
            <label htmlFor={id}>{label}</label>
            <div className="picker-color__surface">
                <span className="picker-color__swatch" style={{ backgroundColor: value }} />
                <span aria-hidden="true">{value.toUpperCase()}</span>
                <span aria-hidden="true">⌄</span>
                {/* Det riktiga input-elementet behåller fokus och färgdialog. */}
                <input id={id} type="color" value={value} disabled={disabled}
                    onChange={event => onChange(event.currentTarget.value)} />
            </div>
        </div>
    );
}
