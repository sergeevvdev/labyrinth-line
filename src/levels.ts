import { z } from "zod";
export type Point = [number, number];
export type Rect = [number, number, number, number];
export type Trap = { at: Point; r: number; delta: Point };
export type Level = {
  id: number;
  mode: number;
  time: number;
  lives: number;
  r: number;
  path: Point[];
  walls: Rect[];
  coins: Point[];
  traps: Trap[];
};
export const tutorial: Level = {
  id: 0,
  mode: 0,
  time: 30,
  lives: 3,
  r: 14,
  path: [
    [94, 322],
    [94, 94],
    [285, 94],
    [285, 305],
    [435, 305],
    [435, 94],
    [626, 94],
    [626, 322],
  ],
  walls: [
    [160, 160, 100, 232],
    [310, 28, 100, 232],
    [460, 160, 100, 232],
  ],
  coins: [
    [94, 94],
    [284, 350],
    [440, 70],
    [626, 180],
  ],
  traps: [
    [130, 198],
    [360, 361],
    [584, 249],
  ].map(([x, y]) => ({ at: [x, y], r: 18, delta: [0, 0] })),
};
const int = z.number().int();
export const schema = z.tuple([
  int.positive(),
  int.min(1).max(3),
  int.positive(),
  int.positive(),
  int.min(21).max(42),
  z.string().regex(/^[0-9A][0-5]( [0-9A][0-5])+$/),
  z.array(int.refine((v) => v !== 0)),
]);
// id, inverted axes, seconds, attempts, corridor half-width, waypoints, signed trap segments
const layouts: z.input<typeof schema>[] = [
  [1, 1, 32, 3, 42, "04 01 91 94", []],
  [2, 2, 32, 3, 41, "01 41 44 A4 A1", []],
  [3, 3, 36, 3, 40, "A4 64 61 11 14 44", []],
  [4, 1, 32, 3, 39, "00 A0 A5 05 03 73", []],
  [5, 3, 35, 3, 38, "15 10 40 45 75 70 A0 A5", []],
  [6, 2, 32, 4, 36, "00 05 45 41 91 95", [2, -4]],
  [7, 1, 33, 4, 36, "A0 00 05 A5 A2 32", [-1, 3, 5]],
  [8, 3, 35, 4, 35, "04 24 20 60 65 A5 A1", [2, -4, 6]],
  [9, 2, 32, 4, 34, "A5 05 00 A0 A3 23 21", [1, -3, 5]],
  [10, 3, 35, 5, 33, "10 15 45 40 90 95 65 62", [-1, 3, -4, 5]],
  [11, 1, 34, 5, 32, "05 00 30 34 74 70 A0 A5", [1, -3, 5, -7]],
  [12, 2, 34, 5, 32, "A0 A5 05 00 70 73 23", [-2, 3, -4, 6]],
  [13, 3, 36, 5, 31, "00 50 53 23 25 A5 A0 70 73", [1, -5, 6, 8]],
  [14, 1, 33, 6, 30, "05 01 31 35 65 60 A0 A5 85 82", [-1, 3, -5, 7, 9]],
  [15, 3, 35, 6, 30, "A5 A0 00 05 75 72 22 24", [1, -2, 3, -4, 6]],
  [16, 2, 32, 6, 29, "00 03 33 30 70 73 A3 A5 05", [1, -3, 4, 5, -8]],
  [17, 3, 34, 6, 29, "A0 80 85 55 50 00 05 35 32", [-2, 4, 5, -6, 8]],
  [18, 1, 31, 7, 28, "05 A5 A0 00 03 73 71 21", [1, -2, 3, -4, 5, -7]],
  [19, 2, 32, 7, 28, "A5 A0 70 75 45 40 00 05 25 21", [1, -3, 5, -6, 7, -9]],
  [20, 3, 34, 8, 27, "00 05 A5 A0 20 23 83 81 41", [1, -2, 3, -4, 5, -6, 8]],
];
function make(data: z.input<typeof schema>): Level {
  const [id, mode, time, lives, w, route, segments] = schema.parse(data);
  const path: Point[] = route
    .split(" ")
    .map(([a, b]) => [80 + 56 * parseInt(a, 16), 70 + 56 * Number(b)]);
  const corridors: Rect[] = path.slice(1).map(([x, y], i) => {
    const [a, b] = path[i];
    if ((x === a) === (y === b)) throw Error("Invalid segment " + id);
    return [
      Math.min(x, a) - w,
      Math.min(y, b) - w,
      Math.max(x, a) + w,
      Math.max(y, b) + w,
    ];
  });
  // Slice the complement into disjoint wall rectangles.
  const cuts = (axis: number, max: number) =>
    [
      ...new Set([
        28,
        max,
        ...corridors.flatMap((r) => [r[axis], r[axis + 2]]),
      ]),
    ].sort((a, b) => a - b);
  const xs = cuts(0, 692),
    ys = cuts(1, 392),
    walls: Rect[] = [];
  xs.slice(1).forEach((right, i) =>
    ys.slice(1).forEach((bottom, j) => {
      const x = xs[i],
        y = ys[j];
      if (
        !corridors.some(
          ([a, b, c, d]) => x >= a && right <= c && y >= b && bottom <= d,
        )
      )
        walls.push([x, y, right - x, bottom - y]);
    }),
  );
  const traps: Trap[] = segments.map((s, i) => {
    const k = Math.abs(s),
      [x, y] = path[k],
      [a, b] = path[k - 1];
    const axis = (v: number): Point => (x === a ? [v, 0] : [0, v]);
    const [u, v] = axis(Math.sign(s) * (w - 9));
    return {
      at: [(x + a) / 2 + u, (y + b) / 2 + v],
      r: 8,
      delta: id >= 11 && i % 2 === 0 ? (x === a ? [0, 12] : [12, 0]) : [0, 0],
    };
  });
  return {
    id,
    mode,
    time,
    lives,
    path,
    walls,
    traps,
    r: 9,
    coins: path.slice(1, -1).filter((_, i) => i % 2 === 0 || i === 1),
  };
}
export const levels = layouts.map(make);
if (new Set(levels.map((l) => l.id)).size !== levels.length)
  throw Error("Duplicate level");
