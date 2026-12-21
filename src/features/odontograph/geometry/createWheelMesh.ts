import type { TriangleMesh } from "../../../shared/geometry/triangleMesh";
import type { PatternWheel } from "../model/patternWheel";
import { createWheelContour } from "./wheelContour";
import type { FlankProfile } from "./wheelProfile";
import type { Point2, Point3 } from "../../../shared/math/point";
import { orientation2D } from "../../../shared/math/vec2";

export interface WheelMeshOptions {
  readonly boreDiameterMm?: number;
  readonly segmentsPerRevolution?: number;
  readonly profile?: FlankProfile;
}

function same(a: Point2, b: Point2): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) < 1e-8;
}

// Punkten måste ligga på vänster sida
// om samtliga tre riktade kanter.
function inTriangle(p: Point2, a: Point2, b: Point2, c: Point2): boolean {
  return orientation2D(a, b, p) >= -1e-10 &&
    orientation2D(b, c, p) >= -1e-10 &&
    orientation2D(c, a, p) >= -1e-10;
}

/**
 * Triangulera en enkel polygon med öronklippning. Dubblerade bryggpunkter
 * får förekomma: de används när centrumhålet kopplas till ytterkonturen.
 */
function triangulate(points: readonly Point2[]): [number, number, number][] {
  // Index till de hörn som fortfarande ingår
  // i den polygon som återstår att triangulera.
  const remaining = points.map((_, index) => index);

  // Varje triangel lagras som tre index
  // till den ursprungliga arrayen points.
  const triangles: [number, number, number][] = [];
  let attempts = 0;

  // När det återstår tre hörn, är trianguleringen klar.
  while (remaining.length > 3) {
    let found = false;

    // För varje hörn i den återstående polygonen, testa om det kan bilda ett "öra".
    for (let i = 0; i < remaining.length; i++) {
      //tar fram index för tre på varandra följande hörn i den återstående polygonen
      //(i - 1 + remaining.length) % remaining.length används för att hantera wrap-around när i är 0
      const ia = remaining[(i - 1 + remaining.length) % remaining.length];
      const ib = remaining[i];
      const ic = remaining[(i + 1) % remaining.length];
      const a = points[ia];
      const b = points[ib];
      const c = points[ic];

      // Förkasta konkava hörn och hörn där
      // de tre punkterna nästan ligger på en rät linje.
      if (orientation2D(a, b, c) <= 1e-10) {
        continue;
      }

      // Kontrollera om någon annan punkt ligger inuti triangeln.
      const contains = remaining.some((index) => {
        if (index === ia || index === ib || index === ic) {
          return false;
        }

        const p = points[index];

        //Hantera de dubblerade bryggpunkterna som används för att koppla centrumhålet till ytterkonturen.
        if (same(p, a) || same(p, b) || same(p, c)) {
          return false;
        }

        return inTriangle(p, a, b, c);
      });

      if (!contains) {
        triangles.push([ia, ib, ic]);
        //tar bort hörnet som just triangulerats från remaining
        remaining.splice(i, 1);
        found = true;
        break;
      }
    }

    if (!found || ++attempts > points.length * 2) {
      throw new Error("Trianguleringen misslyckades. Konturen kan vara för kraftigt svept.");
    }
  }
  // När det återstår exakt tre hörn, lägg till den sista triangeln.
  triangles.push([remaining[0], remaining[1], remaining[2]]);
  return triangles;
}

/**
 * Förbereder hjulets tvådimensionella kontur för triangulering.
 *
 * Hjulets ytterkontur och centrumhål utgör två separata,
 * slutna konturer. Öronklippningsalgoritmen behöver däremot
 * en sammanhängande följd av punkter att arbeta med.
 *
 * Därför skapas en brygga mellan hålets högra punkt
 * och den närmaste ytterkanten i positiv x-riktning.
 *
 * När ytterkonturen följs görs en avstickare över bryggan,
 * ett varv medurs runt hålet och tillbaka över samma brygga.
 * Därefter fortsätter man längs ytterkonturen.
 *
 * Bryggans båda ändpunkter förekommer därför två gånger
 * i den resulterande punktföljden.
 *
 * På detta sätt kan hela hjulets materialyta trianguleras
 * utan att centrumhålet fylls med trianglar.
 *
 * Bryggan är endast ett hjälpmedel vid trianguleringen
 * och utgör ingen fysisk del av hjulet.
 */
function bridgeHole(outer: readonly Point2[], radius: number, segments: number): Point2[] {
  const holePoint: Point2 = { x: radius, y: 0 };
  let edgeIndex = -1;
  let hitX = Infinity;

  //outer är en array av punkter som representerar ytterkonturen av hjulet
  for (let i = 0; i < outer.length; i++) {
    const a = outer[i];
    const b = outer[(i + 1) % outer.length];

    // Kontrollera om kanten a-b korsar x-axeln.
    if ((a.y <= 0 && b.y > 0) || (b.y <= 0 && a.y > 0)) {
      // Beräkna x-koordinaten för ytterkonturens skärningspunkten med x-axeln.
      const t = -a.y / (b.y - a.y);
      const x = a.x + t * (b.x - a.x);

      if (x > radius && x < hitX) {
        hitX = x;
        edgeIndex = i;
      }
    }
  }

  if (edgeIndex < 0) {
    throw new Error("Centrumhålet ligger utanför den fria hjulkonturen.");
  }

  const bridgePoint: Point2 = { x: hitX, y: 0 };

  const result: Point2[] = [];

  for (let i = 0; i < outer.length; i++) {

    // Följ ytterkonturens punkter i deras ursprungliga ordning.
    result.push(outer[i]);

    // När vi når den kant där bryggan ska anslutas
    // gör vi en avstickare runt centrumhålet.
    if (i === edgeIndex) {

      // Gå från ytterkonturen till hålet.
      result.push(bridgePoint, holePoint);

      // Gå ett varv medurs runt centrumhålet.
      // Vi börjar med j = 1 eftersom hålets första
      // punkt, holePoint, redan har lagts till.
      for (let j = 1; j < segments; j++) {

        const angle = -2 * Math.PI * j / segments;

        result.push({
          x: radius * Math.cos(angle),
          y: radius * Math.sin(angle)
        });
      }
      // Återvänd till hålets startpunkt.
      // Följ sedan bryggan tillbaka till ytterkonturen.
      result.push(holePoint, bridgePoint);
    }
  }

  return result;
}

/**
 * Extruderar den fria konturen till ett slutet triangelnät med centrumhål.
 * Till skillnad från den gamla radiella metoden kan spetsar svepa bakåt.
 * Drivhålet modelleras ännu inte.
 */
export function createWheelMesh(
  wheel: PatternWheel,
  options: WheelMeshOptions = {},
): TriangleMesh {
  const boreDiameterMm = options.boreDiameterMm ?? 3;
  const segments = options.segmentsPerRevolution ?? 384;

  if (
    !Number.isFinite(boreDiameterMm) ||
    boreDiameterMm <= 0 ||
    boreDiameterMm >= wheel.rootDiameterMm
  ) {
    throw new RangeError("Centrumhålets diameter måste ligga mellan noll och rotdiametern.");
  }

  const contour = createWheelContour(wheel, {
    profile: options.profile,
    segmentsPerRevolution: segments,
  });
  // Antalet segment för centrumhålet bör vara minst 32 för att undvika triangulering av mycket små trianglar.
  const holeSegments = Math.max(32, Math.ceil(segments / 4));
  const face = bridgeHole(contour.points, boreDiameterMm / 2, holeSegments);
  const faceTriangles = triangulate(face);
  const mesh: TriangleMesh = { vertices: [], normals: [], triangles: [] };
  const halfThickness = wheel.thicknessMm / 2;

  // Registrerar en 3D-punkt och dess normalvektor
  // i triangelnätets parallella arrayer.
  //
  // Returnerar punktens index så att den senare
  // kan refereras från en eller flera trianglar.
  const addVertex = (point: Point3, normal: Point3): number => {
    const index = mesh.vertices.length;
    mesh.vertices.push(point);
    mesh.normals.push(normal);
    return index;
  };

  //Binder ihop framsidan och baksidan av triangelnätet med fyrhörningar.
  const addQuad = (
    a: Point3,
    b: Point3,
    c: Point3,
    d: Point3,
    normal: Point3,
  ): void => {
    const i0 = addVertex(a, normal);
    const i1 = addVertex(b, normal);
    const i2 = addVertex(c, normal);
    const i3 = addVertex(d, normal);
    // Dela fyrhörningen längs diagonalen i0–i2.
    // De två trianglarna delar därför två hörn.
    mesh.triangles.push([i0, i1, i2], [i0, i2, i3]);
  };

  // Framsidan har moturs orientering; baksidan får omvänd ordning.
  for (const [ia, ib, ic] of faceTriangles) {
    const a = face[ia];
    const b = face[ib];
    const c = face[ic];
    const top = [a, b, c].map((p) => addVertex({ ...p, z: halfThickness }, { x: 0, y: 0, z: 1 }));
    const bottom = [a, b, c].map((p) => addVertex({ ...p, z: -halfThickness }, { x: 0, y: 0, z: -1 }));
    mesh.triangles.push([top[0], top[1], top[2]], [bottom[2], bottom[1], bottom[0]]);
  }

  /**
 * Extruderar en tvådimensionell kontur till tredimensionella
 * sidoytor mellan hjulets fram- och baksida.
 *
 * Varje kant i konturen bildar en rektangel som delas
 * upp i två trianglar.
 *
 * isHole anger om konturen tillhör centrumhålet.
 * I så fall vänds både normalvektorn och trianglarnas
 * orientering så att normalen pekar in mot hålet.
 */
  const addWall = (points: readonly Point2[], isHole: boolean): void => {
    // Bearbeta samtliga kanter längs konturen.
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      // Beräkna kantens riktningsvektor och längd.
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy);

      // Hoppa över kanter utan användbar längd.
      // Detta förhindrar degenererade trianglar
      // och division med noll.
      if (length < 1e-9) {
        continue;
      }

      // Rotera kantvektorn 90 grader medurs
      // och normalisera resultatet.
      //
      // Eftersom sidoytan är parallell med z-axeln
      // ligger normalvektorn i xy-planet.
      const normal = { x: dy / length, y: -dx / length, z: 0 };
      // Skapa sidoytans fyra hörn genom att kopiera
      // kantens ändpunkter till fram- och baksidan.
      const bottomA = { ...a, z: -halfThickness };
      const bottomB = { ...b, z: -halfThickness };
      const topA = { ...a, z: halfThickness };
      const topB = { ...b, z: halfThickness };

      if (isHole) {
        // Innerväggen: omvänd punktordning och normal.
        // Normalen ska peka in mot det tomma hålet.
        addQuad(bottomB, bottomA, topA, topB, { x: -normal.x, y: -normal.y, z: 0 });
      } else {
        // Ytterväggen: normalen pekar ut från hjulet.
        addQuad(bottomA, bottomB, topB, topA, normal);
      }
    }
  };

  addWall(contour.points, false);
  const hole = Array.from({ length: holeSegments }, (_, i) => {
    const angle = 2 * Math.PI * i / holeSegments;
    return { x: boreDiameterMm / 2 * Math.cos(angle), y: boreDiameterMm / 2 * Math.sin(angle) };
  });
  addWall(hole, true);

  return mesh;
}
