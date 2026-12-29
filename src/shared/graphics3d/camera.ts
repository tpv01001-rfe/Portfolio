
import type { Vec3 } from "../math/vec3";
import type { Mat4 } from "../math/mat4";
import type { Quaternion } from "../math/quaternion";

import {
  //identityMat4,
  multiplyMat4,
  translationMat4,
} from "../math/mat4";

import {
  identityQuaternion,
  quaternionToMat4,
} from "../math/quaternion";

export type Camera3D = {
  distance: number;
  target: Vec3;
  rotation: Quaternion;
  fov: number;
  near: number;
  far: number;
};

export type CameraMatrices = {
  view: Mat4;
  projection: Mat4;
  viewProjection: Mat4;
  model: Mat4;
  modelView: Mat4;
  modelViewProjection: Mat4;
};

export function createCamera3D(): Camera3D {
  return {
    distance: 350,
    target: { x: 0, y: 0, z: 0 },
    rotation: identityQuaternion(),
    fov: Math.PI / 3,
    near: 1,
    far: 1000,
  };
}

// aspect är bildytans bredd/höjd-förhållande (width / height).
// Används för att anpassa projektionen i horisontell led
// så att modellens proportioner bevaras oavsett bildytans format.
export function perspectiveMat4(
  fov: number,
  aspect: number,
  near: number,
  far: number
): Mat4 {
  if (
    !Number.isFinite(fov) ||
    !Number.isFinite(aspect) ||
    !Number.isFinite(near) ||
    !Number.isFinite(far) ||
    fov <= 0 ||
    fov >= Math.PI ||
    aspect <= 0 ||
    near <= 0 ||
    far <= near
  ) {
    throw new RangeError("Ogiltiga perspektivparametrar.");
  }

  const f = 1 / Math.tan(fov / 2);
  const nf = 1 / (near - far);

  return [
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ];
}

export function getCameraMatrices(
  camera: Camera3D,
  aspect: number
): CameraMatrices {
  // Kameran är placerad på avståndet distance i positiv
  // Z-riktning från target och tittar i negativ Z-riktning.
  //
  // Genom att subtrahera kamerans position uttrycker vi
  // världens koordinater relativt kamerans origo.
  const view = translationMat4(
    -camera.target.x,
    -camera.target.y,
    -camera.distance - camera.target.z
  );


  // I första versionen roterar vi modellen, inte kameran.
  //
  // Quaternionen omvandlas till en rotationsmatris som
  // transformerar modellens lokala koordinater till
  // världskoordinater.
  const model = quaternionToMat4(camera.rotation);


  // Skapa perspektivprojektionsmatrisen utifrån kamerans
  // synfält, bildytans proportioner samt närmaste och
  // bortersta tillåtna djup.
  //
  // Transformerar från kamerakoordinater (view space)
  // till homogena projektionskoordinater (clip space).
  const projection = perspectiveMat4(
    camera.fov,
    aspect,
    camera.near,
    camera.far
  );


  // Kombinera kameratransformationen och projektionen.
  //
  // Gör det möjligt att transformera en punkt direkt
  // från världskoordinater till clip space.
  const viewProjection = multiplyMat4(
    projection,
    view
  );


  // Kombinera modellrotationen och kameratransformationen.
  //
  // Modellens punkter roteras först och uttrycks därefter
  // i kamerans koordinatsystem (view space).
  const modelView = multiplyMat4(
    view,
    model
  );


  // Kombinera hela transformationskedjan.
  //
  // En punkt i modellens lokala koordinatsystem kan nu
  // transformeras direkt till clip space med en enda
  // matris-vektormultiplikation.
  //
  // Perspektivdivision och omvandling till skärmens
  // pixelkoordinater utförs i ett senare steg.
  const modelViewProjection = multiplyMat4(
    projection,
    modelView
  );

  return {
    view,
    projection,
    viewProjection,
    model,
    modelView,
    modelViewProjection,
  };
}
