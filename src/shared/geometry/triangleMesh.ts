import type { Vec3 } from "../math/vec3";

/**
 * Ett indexerat tredimensionellt triangelnät.
 *
 * Beskriver objektets geometri oberoende av
 * kamera, projektion och rendering.
 */
export type TriangleMesh = {

  // Punkternas positioner i objektets koordinatsystem.
  vertices: Vec3[];

  // En normalvektor per vertex.
  // normals[i] tillhör vertices[i].
  normals: Vec3[];

  // Varje triangel består av tre index till vertices.
  // Indexordningen bestämmer triangelns orientering.
  // Flera trianglar kan referera till samma vertex.
  triangles: [number, number, number][];
};
