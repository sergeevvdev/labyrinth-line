import { expect, it } from "vitest";
import { awardedStars } from "./rating";

it("awards one star for finishing and rounds half an odd item count up", () => {
  expect(
    [0, 10, 20, 30, 40, 50].map((score) => awardedStars(score, 5)),
  ).toEqual([1, 1, 1, 2, 2, 3]);
});

it("awards three stars only when all objects have been collected", () => {
  expect([0, 10, 20].map((score) => awardedStars(score, 2))).toEqual([1, 2, 3]);
  expect(awardedStars(0, 0)).toBe(1);
});
