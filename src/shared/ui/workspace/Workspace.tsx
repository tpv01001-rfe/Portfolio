import type { ReactNode } from "react";
import "./Workspace.css";

interface WorkspaceProps {
    readonly toolbar: ReactNode;
    readonly children: ReactNode;
    readonly panel?: ReactNode;
    readonly overlay?: ReactNode;
}

// Panelen ligger ovanpå arbetsytan, inte i dess dokumentflöde.
export function Workspace({ toolbar, children, panel, overlay }: WorkspaceProps) {
    return (
        <div className="workspace">
            {toolbar}
            <div className="workspace__stage">
                {children}
                {panel && <aside className="workspace__panel">{panel}</aside>}
                {overlay}
            </div>
        </div>
    );
}
