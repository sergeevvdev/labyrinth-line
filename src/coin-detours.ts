import type { Point } from "./levels";

export type CoinDetour = {
  /** One-based index of the coin to relocate. */
  coin: number;
  /** One-based segment of the main path, counting from the start. */
  segment: number;
  /** The junction, then waypoints leading to the new coin position. */
  path: [Point, Point, ...Point[]];
  /** Half-width of a new branch. Omit for a detour within existing floor. */
  width?: number;
};

export const coinDetours: Partial<Record<number, CoinDetour[]>> = {
  4: [
    {
      coin: 1,
      segment: 1,
      path: [
        [330, 70],
        [330, 150],
      ],
      width: 25,
    },
  ],
  6: [
    {
      coin: 1,
      segment: 2,
      path: [
        [257, 350],
        [257, 371],
        [224, 371],
      ],
    },
  ],
  9: [
    {
      coin: 2,
      segment: 1,
      path: [
        [402, 350],
        [402, 294],
        [457, 294],
      ],
      width: 20,
    },
  ],
  11: [
    {
      coin: 2,
      segment: 1,
      path: [
        [80, 255],
        [120, 255],
        [120, 241],
      ],
      width: 21,
    },
    {
      coin: 1,
      segment: 1,
      path: [
        [80, 135],
        [130, 135],
        [130, 180],
      ],
      width: 22,
    },
  ],
  13: [
    {
      coin: 1,
      segment: 1,
      path: [
        [290, 70],
        [290, 135],
        [238, 135],
      ],
      width: 23,
    },
    {
      coin: 4,
      segment: 6,
      path: [
        [640, 230],
        [569, 230],
      ],
      width: 22,
    },
  ],
  16: [
    {
      coin: 3,
      segment: 8,
      path: [
        [370, 350],
        [370, 276],
        [328, 276],
      ],
      width: 21,
    },
  ],
  18: [
    {
      coin: 2,
      segment: 1,
      path: [
        [314, 350],
        [314, 306],
        [381, 306],
      ],
      width: 21,
    },
  ],
};
