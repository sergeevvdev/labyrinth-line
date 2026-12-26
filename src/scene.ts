import Phaser from "phaser";
import { FINISH_RADIUS, trapPosition, wallAt, type Run } from "./core";

export function mountScene(
  parent: HTMLElement,
  run: Run,
  tick: (dt: number) => void,
  debug: () => boolean,
) {
  const graphicsReady: Phaser.Types.Scenes.CreateSceneFromObjectConfig = {
    create() {
      const scene = this as Phaser.Scene;
      const background = scene.add.graphics();
      background.fillStyle(0xc5e7db).fillRect(0, 0, 720, 420);
      if (run.level.floor) {
        for (const polygon of run.level.floor) {
          polygon.forEach((ring, i) => {
            background.fillStyle(i === 0 ? 0xfffcf1 : 0xc5e7db).fillPoints(
              ring.map(([x, y]) => ({ x, y })),
              true,
            );
          });
        }
      } else {
        background.fillStyle(0xfffcf1).fillRoundedRect(28, 28, 664, 364, 4);
        for (const [x, y, w, h] of run.level.walls)
          background.fillStyle(0xc5e7db).fillRect(x, y, w, h);
      }
      for (let x = 10; x < 720; x += 16)
        for (let y = 10; y < 420; y += 16) {
          if (wallAt(run.level, x, y, 0))
            background.fillStyle(0x9bcdbd, 0.66).fillCircle(x, y, 1.4);
        }
      const [sx, sy] = run.level.path[0];
      const [fx, fy] = run.level.path.at(-1)!;
      background.fillStyle(0xe5dcff).fillCircle(sx, sy, FINISH_RADIUS);
      background.lineStyle(2, 0xa695e8).strokeCircle(sx, sy, FINISH_RADIUS);
      background.fillStyle(0xffdfa1).fillCircle(fx, fy, FINISH_RADIUS);
      background.lineStyle(2, 0xe7b34f).strokeCircle(fx, fy, FINISH_RADIUS);
      background.fillStyle(0x253b43).fillRoundedRect(fx - 8, fy - 12, 3, 24, 1);
      background.fillStyle(0xfffdfa).fillRect(fx - 5, fy - 12, 16, 12);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++) {
          if ((i + j) % 2 === 0)
            background
              .fillStyle(0x253b43)
              .fillRect(fx - 5 + 4 * i, fy - 12 + 4 * j, 4, 4);
        }

      const objects = scene.add.graphics();
      const render = () => {
        objects.clear();
        run.level.coins.forEach(([x, y], i) => {
          if (run.taken.has(i)) return;
          objects.fillStyle(0xffc64e).fillCircle(x, y, 10);
          objects.fillStyle(0xfff5d2).fillPoints(
            [
              { x, y: y - 8 },
              { x: x + 2, y: y - 2 },
              { x: x + 8, y },
              { x: x + 2, y: y + 2 },
              { x, y: y + 8 },
              { x: x - 2, y: y + 2 },
              { x: x - 8, y },
              { x: x - 2, y: y - 2 },
            ] as Phaser.Math.Vector2[],
            true,
          );
        });
        for (const trap of run.level.traps) {
          const [x, y] = trapPosition(trap, run.elapsed, run.trapSpeed);
          objects.fillStyle(0xe66b6c).fillCircle(x, y, trap.r);
          const cross = trap.r * 0.39;
          objects
            .lineStyle(trap.r * 0.23, 0xfffcf1)
            .lineBetween(x - cross, y - cross, x + cross, y + cross);
          objects.lineBetween(x - cross, y + cross, x + cross, y - cross);
        }
        const { x, y } = run;
        const radius = run.level.r;
        objects
          .fillStyle(run.state === "hit" ? 0xd95462 : 0x6853cc)
          .fillCircle(x, y, radius);
        objects
          .fillStyle(0xffffff)
          .fillCircle(x - radius * 0.31, y - radius * 0.13, radius * 0.14);
        objects.fillCircle(x + radius * 0.31, y - radius * 0.13, radius * 0.14);
        if (debug()) {
          objects
            .lineStyle(1, 0x4131af)
            .strokeCircle(x, y, radius)
            .strokeCircle(fx, fy, FINISH_RADIUS);
          for (const polygon of run.level.floor ?? []) {
            for (const ring of polygon)
              objects.strokePoints(ring.map(([x, y]) => ({ x, y })));
          }
          for (const wall of run.level.walls) objects.strokeRect(...wall);
          for (const trap of run.level.traps) {
            const [a, b] = trapPosition(trap, run.elapsed, run.trapSpeed);
            objects.strokeCircle(a, b, trap.r);
          }
          for (const [a, b] of run.level.coins) objects.strokeCircle(a, b, 10);
        }
      };
      let previous = performance.now();
      scene.events.on(Phaser.Scenes.Events.UPDATE, () => {
        const now = performance.now();
        const delta = Math.min((now - previous) / 1000, 0.25);
        previous = now;
        // Keep moving hazards and joystick collision checks at small intervals.
        const steps = Math.max(1, Math.ceil(delta * 120));
        for (let i = 0; i < steps; i++) tick(delta / steps);
        render();
      });
      render();
    },
  };
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    width: 720,
    height: 420,
    parent,
    banner: false,
    audio: { noAudio: true },
    input: { mouse: false, touch: false, keyboard: false },
    scene: graphicsReady,
    transparent: false,
  });
  return () => game.destroy(true);
}
