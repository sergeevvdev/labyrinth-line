import { describe, expect, it } from "vitest";
import { FINISH_RADIUS, Run, SPEED, invert } from "./core";
import { levels, tutorial, type Level, type Point } from "./levels";
import { coinDetours } from "./coin-detours";
import { awardedStars, POINTS_PER_OBJECT } from "./rating";

describe("input and attempts", () => {
  it("inverts each axis independently", () => {
    expect([0, 1, 2, 3].map((i) => invert(4, 5, i))).toEqual([
      [4, 5],
      [-4, 5],
      [4, -5],
      [-4, -5],
    ]);
  });
  it("checks the swept path before awarding a win", () => {
    const game = new Run(tutorial, "revealed");
    game.move(600, 0);
    expect(game.state).toBe("hit");
    expect(game.x).toBeLessThan(160);
    expect(game.left).toBe(2);
  });
  it("resets items, movement, and time after a single paid mistake", () => {
    const game = new Run(tutorial, "revealed");
    game.move(0, -168);
    expect(game.score).toBe(10);
    game.tick(1);
    game.fail("release");
    game.fail("release");
    expect(game.left).toBe(2);
    game.tick(0.5);
    expect(game.state).toBe("count");
    expect(game.remaining).toBe(tutorial.time);
    game.move(0, -100);
    expect([game.x, game.y]).toEqual(tutorial.path[0]);
    expect(game.score).toBe(0);
    expect(game.taken.size).toBe(0);
  });
  it("pauses time and charges one attempt when it expires", () => {
    const game = new Run(tutorial, "revealed");
    game.move(0, -10);
    game.pause();
    game.tick(60);
    expect(game.remaining).toBe(tutorial.time);
    game.resume();
    game.tick(tutorial.time);
    expect(game.reason).toBe("time");
    expect(game.left).toBe(2);
  });
  it("reveals the surprise after a failed attempt on the same board", () => {
    const game = new Run({ ...tutorial, mode: 3 }, "surprise");
    game.fail("release");
    game.tick(0.5);
    expect(game.state).toBe("reveal");
    game.reveal();
    expect(game.phase).toBe("revealed");
    expect(game.left).toBe(2);
  });
});

function follow(level: Level, route: Point[], controller: string) {
  const game = new Run(level, "campaign");
  for (const [x, y] of route) {
    const dx = x - game.x;
    const dy = y - game.y;
    const duration = Math.hypot(dx, dy) / SPEED;
    const steps =
      controller === "mouse" ? 1 : Math.max(1, Math.ceil(duration * 120));
    const [a, b] = invert(dx / steps, dy / steps, level.mode);
    for (let i = 0; i < steps && game.active; i++) {
      game.move(a, b);
      game.tick(duration / steps);
    }
    if (!game.active) break;
  }
  expect(game.state, `${game.x}, ${game.y}: ${game.reason}`).toBe("won");
  expect(game.elapsed).toBeLessThan(level.time);
  return game;
}

describe("campaign routes", () => {
  for (const level of levels) {
    const detours = coinDetours[level.id] ?? [];
    for (const controller of ["mouse", "joystick"]) {
      it(`clears level ${level.id} with ${controller}`, () => {
        expect(
          level.path.every(
            ([x, y]) =>
              x >= 28 + FINISH_RADIUS &&
              x <= 692 - FINISH_RADIUS &&
              y >= 28 + FINISH_RADIUS &&
              y <= 392 - FINISH_RADIUS,
          ),
        ).toBe(true);
        const game = follow(level, level.path.slice(1), controller);
        expect(game.score).toBe(
          (level.coins.length - detours.length) * POINTS_PER_OBJECT,
        );
        expect(awardedStars(game.score, level.coins.length)).toBe(
          detours.length ? 2 : 3,
        );
      });

      if (detours.length) {
        it(`collects every coin on level ${level.id} with ${controller}`, () => {
          const route = level.path
            .slice(1)
            .flatMap((point, index) => [
              ...detours
                .filter(({ segment }) => segment === index + 1)
                .flatMap(({ path }) => [
                  ...path,
                  ...path.slice(0, -1).reverse(),
                ]),
              point,
            ]);
          const game = follow(level, route, controller);
          expect(game.score).toBe(level.coins.length * POINTS_PER_OBJECT);
          expect(awardedStars(game.score, level.coins.length)).toBe(3);
        });
      }
    }
  }
});
