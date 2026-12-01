import { useContext } from "react";
import { SplitPaneContext } from "./SplitPaneContext";
import type { ReactNode } from "react";
import "./Viewport.css";

interface ViewportProps {
    readonly title: string;
    readonly children: ReactNode;
    readonly actions?: ReactNode;
    readonly footer?: ReactNode;
    readonly onResetView?: () => void;
}

export function Viewport({ title, children, actions, footer, onResetView }: ViewportProps) {
    const pane = useContext(SplitPaneContext);
    const label = pane?.maximized ? "Återställ delad vy" : "Maximera vy";

    return (
        <section className="workspace-viewport">
            <header className="workspace-viewport__header">
                <h3>{title}</h3>
                <div className="workspace-viewport__actions">
                    {actions}
                    {onResetView && (
                        <button type="button"
                            className="workspace-viewport__maximize"
                            aria-label={`Återställ vy: ${title}`}
                            title="Återställ vy"
                            onClick={onResetView}>
                            <svg viewBox="0 0 24 24" width="16" height="16"
                                fill="none" stroke="currentColor"
                                strokeWidth="1.7" aria-hidden="true">
                                <path d="M3 4v6h6 M3 10a9 9 0 1 1 2 8" />
                            </svg>
                        </button>
                    )}
                    {pane && (
                        <button type="button"
                            className="workspace-viewport__maximize"
                            aria-label={`${label}: ${title}`}
                            title={label}
                            onClick={pane.toggleMaximized}>
                            <svg viewBox="0 0 24 24" width="16" height="16"
                                fill="none" stroke="currentColor"
                                strokeWidth="1.7" aria-hidden="true">
                                <path d={pane.maximized
                                    ? "M3 9h6V3 M21 9h-6V3 M3 15h6v6 M21 15h-6v6"
                                    : "M9 3H3v6 M15 3h6v6 M3 15v6h6 M21 15v6h-6"} />
                            </svg>
                        </button>
                    )}
                </div>
            </header>
            <div className="workspace-viewport__body">{children}</div>
            {footer && <footer>{footer}</footer>}
        </section>
    );
}
