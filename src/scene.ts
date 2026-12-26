import Phaser from "phaser";
import { FINISH_RADIUS, trapPosition, type Run } from "./core";
import { BOARD_HEIGHT, BOARD_WIDTH, paintBoard } from "./board-art";

const coinRadius = 10;
const burstDuration = 440;

function inkBlot(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  r: number,
) {
  const shape = Array.from({ length: 32 }, (_, index) => {
    const angle = (index / 32) * Math.PI * 2;
    const radius =
      r * (0.9 + 0.08 * Math.sin(5 * angle) + 0.025 * Math.cos(8 * angle));
    return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius };
  });
  const a = r * 0.28;
  graphics.fillStyle(0x653749).fillPoints(shape, true);
  graphics.lineStyle(0.8, 0x452533).strokePoints(shape, true);
  graphics.lineStyle(Math.max(1.6, r * 0.22), 0xfff1cf);
  graphics.lineBetween(x - a, y - a, x + a, y + a);
  graphics.lineBetween(x + a, y - a, x - a, y + a);
}

function coin(graphics: Phaser.GameObjects.Graphics, x: number, y: number) {
  graphics.fillStyle(0xdd9624).fillCircle(x, y, coinRadius);
  graphics.lineStyle(1.2, 0x8c5419).strokeCircle(x, y, coinRadius);
  graphics.fillStyle(0xebb349).fillCircle(x, y, 7.4);
  graphics.lineStyle(0.8, 0xf9d079).strokeCircle(x, y, 7.4);
  graphics.fillStyle(0xfff1c9).fillPoints(
    [
      { x, y: y - 5.2 },
      { x: x + 1.5, y: y - 1.5 },
      { x: x + 5.2, y },
      { x: x + 1.5, y: y + 1.5 },
      { x, y: y + 5.2 },
      { x: x - 1.5, y: y + 1.5 },
      { x: x - 5.2, y },
      { x: x - 1.5, y: y - 1.5 },
    ],
    true,
  );
}

export function mountScene(
  parent: HTMLElement,
  run: Run,
  tick: (dt: number) => void,
  debug: () => boolean,
  showTrail: () => boolean,
) {
  const graphicsReady: Phaser.Types.Scenes.CreateSceneFromObjectConfig = {
    create() {
      const scene = this as Phaser.Scene;
      const board = scene.textures.createCanvas(
        "board",
        BOARD_WIDTH,
        BOARD_HEIGHT,
      );
      const trail = scene.textures.createCanvas(
        "trail",
        BOARD_WIDTH,
        BOARD_HEIGHT,
      );
      if (!board || !trail) throw new Error("Unable to create board textures");
      paintBoard(board.context, run.level);
      board.refresh();
      scene.add.image(0, 0, "board").setOrigin(0);
      const trace = scene.add.image(0, 0, "trail").setOrigin(0).setAlpha(0.21);
      const pen = trail.context;
      pen.strokeStyle = "#765197";
      pen.lineWidth = 2.6;
      pen.lineCap = "round";
      let trailChanged = false;
      const bursts = new Map<number, number>();
      const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
      let displayTime = 0;
      run.onTravel = (x0, y0, x1, y1) => {
        pen.beginPath();
        pen.moveTo(x0, y0);
        pen.lineTo(x1, y1);
        pen.stroke();
        trailChanged = true;
      };
      run.onReset = () => {
        pen.clearRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
        trailChanged = true;
        bursts.clear();
      };

      const objects = scene.add.graphics();
      const [fx, fy] = run.level.path.at(-1)!;
      const render = () => {
        if (trailChanged) {
          trail.refresh();
          trailChanged = false;
        }
        trace.setVisible(showTrail());
        objects.clear();
        run.level.coins.forEach(([x, y], i) => {
          if (!run.taken.has(i)) {
            bursts.delete(i);
            coin(objects, x, y);
            return;
          }
          if (reducedMotion.matches) return;
          const start = bursts.get(i) ?? displayTime;
          bursts.set(i, start);
          const age = (displayTime - start) / burstDuration;
          if (age >= 1) return;
          objects
            .lineStyle(1, 0xc88328, 1 - age)
            .strokeCircle(x, y, 10 + age * 17);
          for (let ray = 0; ray < 8; ray++) {
            const angle = (ray / 8) * Math.PI * 2;
            const distance = 8 + age * 22;
            objects
              .fillStyle(0xd49027, 1 - age)
              .fillCircle(
                x + Math.cos(angle) * distance,
                y + Math.sin(angle) * distance,
                1.3,
              );
          }
        });
        for (const trap of run.level.traps) {
          const [x, y] = trapPosition(trap, run.elapsed, run.trapSpeed);
          inkBlot(objects, x, y, trap.r);
        }
        const { x, y } = run;
        const radius = run.level.r;
        objects
          .fillStyle(run.state === "hit" ? 0xb74b56 : 0x8765b5)
          .fillCircle(x, y, radius);
        objects.lineStyle(1.25, 0x422d61).strokeCircle(x, y, radius);
        if (debug()) {
          objects
            .lineStyle(1, 0x4131af)
            .strokeCircle(x, y, radius)
            .strokeCircle(fx, fy, FINISH_RADIUS);
          for (const polygon of run.level.floor ?? []) {
            for (const ring of polygon) {
              objects.strokePoints(ring.map(([x, y]) => ({ x, y })));
            }
          }
          for (const wall of run.level.walls) objects.strokeRect(...wall);
          for (const trap of run.level.traps) {
            const [a, b] = trapPosition(trap, run.elapsed, run.trapSpeed);
            objects.strokeCircle(a, b, trap.r);
          }
          for (const [a, b] of run.level.coins)
            objects.strokeCircle(a, b, coinRadius);
        }
      };
      let previous = performance.now();
      scene.events.on(Phaser.Scenes.Events.UPDATE, () => {
        const now = performance.now();
        const delta = Math.min((now - previous) / 1000, 0.25);
        previous = now;
        const steps = Math.max(1, Math.ceil(delta * 120));
        for (let i = 0; i < steps; i++) tick(delta / steps);
        if (run.state !== "paused") displayTime += delta * 1000;
        render();
      });
      render();
    },
  };
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    parent,
    banner: false,
    audio: { noAudio: true },
    input: { mouse: false, touch: false, keyboard: false },
    scene: graphicsReady,
    transparent: false,
  });
  return {
    destroy() {
      run.onTravel = () => {};
      run.onReset = () => {};
      game.destroy(true);
    },
  };
}
