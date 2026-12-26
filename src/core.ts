import type { Level, Point, Trap } from "./levels";

import { outsideFloor } from "./corridors";
import { POINTS_PER_OBJECT } from "./rating";

export const SPEED = 210;
export const FINISH_RADIUS = 24;
export type Phase = "practice" | "surprise" | "revealed" | "campaign";
export type State =
  "ready" | "playing" | "paused" | "hit" | "count" | "lost" | "won" | "reveal";
export type Failure = "wall" | "trap" | "time" | "release";

export function invert(x: number, y: number, mode: number): Point {
  return [mode & 1 ? -x : x, mode & 2 ? -y : y];
}

export function trapPosition(trap: Trap, elapsed: number, speed = 1): Point {
  const progress = (1 - Math.cos(elapsed * speed * 2)) / 2;
  return [
    trap.at[0] + trap.delta[0] * progress,
    trap.at[1] + trap.delta[1] * progress,
  ];
}

export function wallAt(level: Level, x: number, y: number, radius = level.r) {
  return (
    Math.min(x - 28, y - 28, 692 - x, 392 - y) <= radius ||
    (level.floor
      ? outsideFloor(level.floor, x, y, radius)
      : level.walls.some(
          ([a, b, w, h]) =>
            Math.hypot(
              Math.max(a - x, 0, x - a - w),
              Math.max(b - y, 0, y - b - h),
            ) <= radius,
        ))
  );
}

export class Run {
  state: State = "ready";
  prior: State = "ready";
  elapsed = 0;
  left: number;
  delay = 0;
  reason: Failure = "wall";
  score = 0;
  taken = new Set<number>();
  x: number;
  y: number;
  count = 1.5;
  infinite = false;
  untimed = false;
  trapSpeed = 1;
  raw: Point = [0, 0];
  vector: Point = [0, 0];
  onChange = () => {};
  onSound: (event: "coin" | "win" | "hit" | "ready") => void = () => {};
  onStop = () => {};
  onReset = () => {};
  onTravel: (x0: number, y0: number, x1: number, y1: number) => void = () => {};

  constructor(
    public level: Level,
    public phase: Phase,
  ) {
    this.left = level.lives;
    [this.x, this.y] = level.path[0];
  }
  get active() {
    return this.state === "ready" || this.state === "playing";
  }
  get remaining() {
    return Math.max(0, this.level.time - this.elapsed);
  }

  reset(count = 0) {
    this.onStop();
    [this.x, this.y] = this.level.path[0];
    this.taken.clear();
    this.score = this.elapsed = 0;
    this.raw = this.vector = [0, 0];
    this.delay = count;
    this.state = count > 0 ? "count" : "ready";
    this.onReset();
    this.onChange();
  }
  restart() {
    this.left = this.level.lives;
    this.reset();
  }
  pause() {
    if (!this.active && this.state !== "count") return;
    this.prior = this.state;
    this.state = "paused";
    this.onStop();
    this.onChange();
  }
  resume() {
    if (this.state !== "paused") return;
    this.state = this.prior;
    this.onChange();
  }
  fail(reason: Failure) {
    if (!this.active) return;
    this.reason = reason;
    if (this.phase !== "practice" && !this.infinite) this.left--;
    this.state = "hit";
    this.delay = 0.48;
    this.onStop();
    this.onSound("hit");
    this.onChange();
  }
  win() {
    if (!this.active) return;
    this.state = "won";
    this.onStop();
    this.onSound("win");
    this.onChange();
  }
  collect(i: number) {
    if (i < 0 || this.taken.has(i)) return;
    this.taken.add(i);
    if (this.phase !== "practice") this.score += POINTS_PER_OBJECT;
    this.onSound("coin");
    this.onChange();
  }
  hazard(x: number, y: number): Failure | undefined {
    if (wallAt(this.level, x, y)) return "wall";
    if (
      this.level.traps.some((trap) => {
        const [a, b] = trapPosition(trap, this.elapsed, this.trapSpeed);
        return Math.hypot(x - a, y - b) <= trap.r + this.level.r;
      })
    )
      return "trap";
  }
  move(x: number, y: number) {
    if (!this.active || !(x || y) || !Number.isFinite(x) || !Number.isFinite(y))
      return;
    this.state = "playing";
    this.raw = [x, y];
    const [dx, dy] = (this.vector = invert(x, y, this.level.mode));
    const startX = this.x;
    const startY = this.y;
    const steps = Math.ceil(Math.hypot(dx, dy));
    let collision: Failure | undefined;
    let finished = false;
    const [fx, fy] = this.level.path.at(-1)!;
    for (let i = 0; i < steps; i++) {
      const a = this.x + dx / steps,
        b = this.y + dy / steps;
      collision = this.hazard(a, b);
      if (collision) break;
      this.x = a;
      this.y = b;
      this.level.coins.forEach(([cx, cy], j) => {
        if (Math.hypot(this.x - cx, this.y - cy) <= this.level.r + 10)
          this.collect(j);
      });
      if (Math.hypot(this.x - fx, this.y - fy) <= FINISH_RADIUS) {
        finished = true;
        break;
      }
    }
    if (startX !== this.x || startY !== this.y)
      this.onTravel(startX, startY, this.x, this.y);
    if (collision) this.fail(collision);
    else if (finished) this.win();
  }
  tick(dt: number) {
    if (this.state === "playing") {
      this.elapsed += dt;
      if (
        this.phase !== "practice" &&
        this.phase !== "surprise" &&
        !this.untimed &&
        this.remaining === 0
      )
        this.fail("time");
      else if (this.hazard(this.x, this.y) === "trap") this.fail("trap");
    } else if (this.state === "hit" && (this.delay -= dt) <= 0) {
      if (this.left <= 0) this.state = "lost";
      else if (this.phase === "surprise") this.state = "reveal";
      else this.reset(this.count);
      this.onChange();
    } else if (this.state === "count" && (this.delay -= dt) <= 0) {
      this.state = "ready";
      this.onSound("ready");
      this.onChange();
    }
  }
  reveal() {
    this.phase = "revealed";
    this.reset(this.count);
  }
}
