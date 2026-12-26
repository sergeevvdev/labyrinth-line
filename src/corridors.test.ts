import { expect, it } from "vitest";
import { buildFloor, outsideFloor } from "./corridors";
import { levels } from "./levels";

it("tests the disc against diagonal walls and permits crossing a join", () => {
  const floor = buildFloor(
    [
      [100, 100],
      [200, 150],
      [300, 150],
    ],
    28,
  );
  expect(outsideFloor(floor, 150, 125, 9)).toBe(false);
  expect(outsideFloor(floor, 150, 145, 9)).toBe(false);
  expect(outsideFloor(floor, 150, 149, 9)).toBe(true);
  expect(outsideFloor(floor, 150, 149)).toBe(false);
  expect(outsideFloor(floor, 200, 150, 9)).toBe(false);
});

it("uses multiple trap radii and keeps entire traps within the floor", () => {
  const radii = new Set<number>();
  for (const { floor, traps } of levels) {
    for (const {
      r,
      at: [x, y],
      delta: [dx, dy],
    } of traps) {
      radii.add(r);
      expect(outsideFloor(floor!, x, y, r)).toBe(false);
      expect(outsideFloor(floor!, x + dx, y + dy, r)).toBe(false);
    }
  }
  expect(radii.size).toBeGreaterThanOrEqual(3);
});
