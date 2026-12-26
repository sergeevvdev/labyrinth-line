import polygonClipping, {
  type MultiPolygon,
  type Ring,
} from "polygon-clipping";
import type { Point } from "./levels";

function corridorRings(path: Point[], width: number): Ring[] {
  const turns: Ring[] = path.map(([x, y]) => [
    [x - width, y - width],
    [x + width, y - width],
    [x + width, y + width],
    [x - width, y + width],
  ]);
  const passages: Ring[] = path.slice(1).map(([x, y], i) => {
    const [a, b] = path[i];
    const length = Math.hypot(x - a, y - b);
    if (!length) throw new Error("Consecutive waypoints must differ");
    const u = ((b - y) / length) * width;
    const v = ((x - a) / length) * width;
    return [
      [a + u, b + v],
      [x + u, y + v],
      [x - u, y - v],
      [a - u, b - v],
    ];
  });
  return [...turns, ...passages];
}

export function buildFloor(
  path: Point[],
  width: number,
  branches: { path: Point[]; width: number }[] = [],
): MultiPolygon {
  const [first, ...rest] = [
    ...corridorRings(path, width),
    ...branches.flatMap((branch) => corridorRings(branch.path, branch.width)),
  ];
  return polygonClipping.union([first], ...rest.map((ring) => [ring]));
}

// Check the merged outline so joins never behave like internal walls.
export function outsideFloor(
  floor: MultiPolygon,
  x: number,
  y: number,
  radius = 0,
) {
  return !floor.some((polygon) => {
    let inside = false;
    for (const ring of polygon) {
      for (let i = 1; i < ring.length; i++) {
        const [ax, ay] = ring[i - 1];
        const [bx, by] = ring[i];
        const dx = bx - ax;
        const dy = by - ay;
        const t = Math.max(
          0,
          Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)),
        );
        if ((x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2 <= radius ** 2)
          return false;
        if (ay > y !== by > y && x < ax + ((y - ay) * dx) / dy)
          inside = !inside;
      }
    }
    return inside;
  });
}
