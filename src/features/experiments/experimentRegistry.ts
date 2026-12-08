
import { lazy, type ComponentType, type LazyExoticComponent } from "react";

type ExperimentDefinition = {
  title: string;
  description: string;
  icon: string;
  component: LazyExoticComponent<ComponentType>;
};

export const experimentRegistry = {
  nurbs: {
    title: "NURBS",
    description: "Experiment med NURBS-kurvor och ytor.",
    icon: "∿",
    component: lazy(() => import("./nurbs/Nurbs")),
  },
  "molecular-viewer": {
    title: "Molecular Viewer",
    description: "Interaktiv molekylvisualisering (som gamla Java-appleten).",
    icon: "⚛",
    component: lazy(() =>
      import("./molecular-viewer/MolecularViewer")
    ),
  },
  "drag-and-drop": {
    title: "Drag & Drop Lab",
    description: "Experiment med dragoperationer, "
      + "snapping och drop zones.",
    icon: "⠿",
    component: lazy(() =>
      import("./drag-and-drop/DragLab")
    ),
  },
  "sprite-lab": {
    title: "Sprite Lab",
    description: "Återanvändbara bildresurser och sprites i Canvas2D.",
    icon: "▧",
    component: lazy(() => import("./sprite-lab/SpriteLab")),
  },
} satisfies Record<string, ExperimentDefinition>;

export type ExperimentId = keyof typeof experimentRegistry;

export function isExperimentId(
  value: string
): value is ExperimentId {
  return Object.prototype.hasOwnProperty.call(
    experimentRegistry,
    value
  );
}

export const experimentItems = (
  Object.keys(experimentRegistry) as ExperimentId[]
).map(id => ({
  id,
  label: experimentRegistry[id].title,
  icon: experimentRegistry[id].icon,
}));
