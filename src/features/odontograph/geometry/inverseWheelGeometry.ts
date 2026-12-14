import { constructWheelFromLineSegments, type LineSegment, type InverseConstructionOptions } from '../model/inverseWheelConstruction';
import type { PatternWheel } from '../model/patternWheel';
import { createWheelContour, type WheelContour } from './wheelContour';
import { createWheelMesh, type WheelMeshOptions } from './createWheelMesh';
import type { TriangleMesh } from '../../../shared/geometry/triangleMesh';

export interface InverseWheelGeometry {
    readonly wheel: PatternWheel;
    readonly contour: WheelContour;
    readonly mesh: TriangleMesh;
}

/** Returnera resultat först när båda geometristegen har lyckats. */
export function constructWheelGeometry(
    source: PatternWheel,
    segments: readonly LineSegment[],
    options: InverseConstructionOptions,
    geometryOptions: WheelMeshOptions = {},
): InverseWheelGeometry {
    const wheel = constructWheelFromLineSegments(source, segments, options);
    const contour = createWheelContour(wheel, geometryOptions);
    const mesh = createWheelMesh(wheel, geometryOptions);
    return { wheel, contour, mesh };
}
