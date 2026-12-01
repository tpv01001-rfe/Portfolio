import { createContext } from "react";

export interface SplitPaneControls {
    readonly maximized: boolean;
    readonly toggleMaximized: () => void;
}

// Viewport fungerar även utanför en SplitView.
export const SplitPaneContext =
    createContext<SplitPaneControls | null>(null);
