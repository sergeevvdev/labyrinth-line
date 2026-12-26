import { FINISH_RADIUS } from "./core";
import type { Level, Rect } from "./levels";

export const BOARD_WIDTH = 720;
export const BOARD_HEIGHT = 420;

const paper = "#fff1cf";
const ink = "#382843";
const themes: {
  start: string;
  end: string;
  hatchInk: string;
  hatches: Rect[];
}[] = [
  {
    start: "#51426e",
    end: "#33294c",
    hatchInk: "#bdb1d4",
    hatches: [
      [108, 286, 118, 48],
      [350, 65, 78, 91],
      [511, 208, 69, 105],
      [682, 241, 26, 57],
      [34, 8, 122, 17],
    ],
  },
  {
    start: "#537568",
    end: "#39594c",
    hatchInk: "#d2dfb6",
    hatches: [
      [15, 123, 24, 76],
      [168, 158, 51, 108],
      [352, 137, 68, 42],
      [518, 159, 61, 72],
      [368, 347, 111, 30],
      [586, 20, 78, 31],
    ],
  },
  {
    start: "#52738b",
    end: "#344c68",
    hatchInk: "#b7cfda",
    hatches: [
      [14, 298, 23, 68],
      [125, 307, 94, 34],
      [348, 65, 72, 112],
      [518, 243, 56, 64],
      [681, 123, 27, 125],
      [16, 8, 92, 21],
    ],
  },
];

function drawGrain(context: CanvasRenderingContext2D) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 192;
  const grain = tile.getContext("2d")!;
  const pixels = grain.createImageData(tile.width, tile.height);
  let seed = 19;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const value = seed >>> 24;
    const shade = value > 127 ? 245 : 44;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = shade;
    pixels.data[i + 3] = 12 + Math.abs(value - 127) * 0.19;
  }
  grain.putImageData(pixels, 0, 0);
  context.save();
  context.globalCompositeOperation = "soft-light";
  context.fillStyle = context.createPattern(tile, "repeat")!;
  context.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
  context.restore();
}

function drawZone(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  fill: string,
  border: string,
) {
  context.beginPath();
  context.arc(x, y, FINISH_RADIUS, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = border;
  context.lineWidth = 1.5;
  context.stroke();
  context.beginPath();
  context.arc(x, y, FINISH_RADIUS - 4, 0, Math.PI * 2);
  context.lineWidth = 0.7;
  context.stroke();
}

export function paintBoard(context: CanvasRenderingContext2D, level: Level) {
  const theme = themes[(Math.max(1, level.id) - 1) % themes.length];
  const background = context.createLinearGradient(
    0,
    0,
    BOARD_WIDTH,
    BOARD_HEIGHT,
  );
  background.addColorStop(0, theme.start);
  background.addColorStop(1, theme.end);
  context.fillStyle = background;
  context.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

  const floor = new Path2D();
  if (level.floor) {
    for (const polygon of level.floor) {
      for (const ring of polygon) {
        const [[x, y], ...points] = ring;
        floor.moveTo(x, y);
        for (const [px, py] of points) floor.lineTo(px, py);
        floor.closePath();
      }
    }
  } else {
    floor.rect(28, 28, BOARD_WIDTH - 56, BOARD_HEIGHT - 56);
    for (const wall of level.walls) floor.rect(...wall);
  }

  context.save();
  const wallMask = new Path2D();
  wallMask.rect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
  wallMask.addPath(floor);
  context.clip(wallMask, "evenodd");
  context.strokeStyle = theme.hatchInk;
  context.globalAlpha = 0.3;
  context.lineWidth = 3.5;
  for (const [x, y, w, h] of theme.hatches) {
    context.save();
    context.beginPath();
    context.rect(x, y, w, h);
    context.clip();
    context.beginPath();
    for (let offset = -h; offset < w; offset += 10) {
      context.moveTo(x + offset, y + h);
      context.lineTo(x + offset + h, y);
    }
    context.stroke();
    context.restore();
  }
  context.restore();

  context.fillStyle = paper;
  context.fill(floor, "evenodd");
  context.strokeStyle = "#251832bb";
  context.lineWidth = 1.3;
  context.stroke(floor);

  drawZone(context, ...level.path[0], "#e8d8eb", "#9c81af");
  const [x, y] = level.path.at(-1)!;
  drawZone(context, x, y, "#eccc76", "#93632c");
  context.fillStyle = ink;
  context.fillRect(x - 9, y - 11, 2, 22);
  context.fillStyle = paper;
  context.fillRect(x - 7, y - 11, 16, 12);
  context.fillStyle = ink;
  for (let row = 0; row < 3; row++) {
    for (let col = row % 2; col < 4; col += 2) {
      context.fillRect(x - 7 + col * 4, y - 11 + row * 4, 4, 4);
    }
  }
  drawGrain(context);
}
