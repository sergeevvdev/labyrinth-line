import { describe, expect, it } from "vitest";
import { FINISH_RADIUS, Run, SPEED, invert } from "./core";
import { levels, tutorial } from "./levels";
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
    game.move(0, -228);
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

describe("campaign routes", () => {
  for (const level of levels) {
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
        const game = new Run(level, "campaign");
        for (const [x, y] of level.path.slice(1)) {
          const dx = x - game.x,
            dy = y - game.y;
          const n =
            controller === "mouse"
              ? 1
              : Math.ceil((Math.hypot(dx, dy) / SPEED) * 120);
          const [a, b] = invert(dx / n, dy / n, level.mode);
          for (let i = 0; i < n; i++) {
            game.move(a, b);
            game.tick(
              controller === "mouse" ? Math.hypot(dx, dy) / SPEED : 1 / 120,
            );
            if (!game.active) break;
          }
          if (!game.active) break;
        }
        expect(game.state, `${game.x}, ${game.y}: ${game.reason}`).toBe("won");
        expect(game.elapsed).toBeLessThan(level.time);
        expect(game.score).toBe(level.coins.length * POINTS_PER_OBJECT);
      });
    }
  }
});
