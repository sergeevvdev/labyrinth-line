import { test, expect, type Page } from "@playwright/test";

async function begin(page: Page) {
  await page.goto("/");
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
  return (await canvas.boundingBox())!;
}
const route = [
  [80, 294],
  [80, 126],
  [584, 126],
  [584, 294],
];
async function follow(
  page: Page,
  startX: number,
  startY: number,
  width: number,
  reverseX: boolean,
) {
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(true);
  for (const [x, y] of route.slice(1)) {
    await page.mouse.move(
      Math.round(
        startX + (((x - route[0][0]) * width) / 720) * (reverseX ? -1 : 1),
      ),
      Math.round(startY + ((y - route[0][1]) * width) / 720),
      { steps: 10 },
    );
  }
  await page.mouse.up();
}

test("first visit starts level one, then opens level two and saves progress", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const rect = await begin(page);
  await expect(page.getByRole("heading", { name: "Уровень 01" })).toBeVisible();
  await expect(page.getByText("Обучение", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Карта уровней/ })).toHaveCount(
    0,
  );
  await follow(page, rect.x + 95, rect.y + rect.height - 95, rect.width, false);
  await expect(page.getByText("Слишком просто, правда?")).toBeVisible();
  await expect(page.getByText("Инверсия", { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "Попробовать ещё раз" }).click();
  await follow(
    page,
    rect.x + rect.width - 95,
    rect.y + rect.height - 95,
    rect.width,
    true,
  );
  await expect(page.getByRole("img", { name: "Звёзды 3/3" })).toBeVisible();
  await expect(page.getByRole("button", { name: "К кампании" })).toBeVisible();
  await page.getByRole("button", { name: "Следующий уровень" }).click();
  await expect(page.getByRole("heading", { name: "Уровень 02" })).toBeVisible();
  await page.getByRole("button", { name: /Карта уровней/ }).click();
  await expect(
    page.getByRole("button", { name: "Уровень 1", exact: true }),
  ).toHaveAccessibleDescription("Звёзды 3/3");
  await expect(
    page.getByRole("button", { name: "Уровень 2", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Уровень 3 · Закрыт", exact: true }),
  ).toBeDisabled();
  await page.reload();
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Level 2", exact: true }),
  ).toBeEnabled();
  await expect(page.getByRole("heading", { name: "Campaign" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("drag outside without pointer lock and release exactly one attempt", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLElement.prototype, "requestPointerLock", {
      value: undefined,
    });
    localStorage.setItem("loop.complete", "1");
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Уровень 1", exact: true }).click();
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
  const rect = (await canvas.boundingBox())!;
  await page.mouse.move(rect.x + 70, rect.y + 8);
  await page.mouse.down();
  await page.mouse.move(rect.x + 70, rect.y - 20);
  await expect(
    page.getByText("Курсор без блокировки", { exact: false }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toBeHidden();
  await page.mouse.up();
  await expect(page.getByRole("status")).toHaveText("Кнопка отпущена");
  await expect(page.getByTestId("lives")).toHaveText("2");
  await expect(page.getByRole("status")).toBeHidden();
  await expect(page.getByTestId("time")).toHaveText("32");
});

test("first campaign win unlocks level two and saves a record", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("loop.complete", "1"));
  await page.goto("/");
  await page.getByRole("button", { name: "Уровень 1", exact: true }).click();
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
  const rect = (await canvas.boundingBox())!;
  let x = rect.x + rect.width - 60,
    y = rect.y + rect.height * 0.5;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(true);
  for (const [dx, dy] of [
    [0, -168],
    [-504, 0],
    [0, 168],
  ]) {
    x += (dx * rect.width) / 720;
    y += (dy * rect.width) / 720;
    await page.mouse.move(x, y, { steps: 12 });
  }
  await page.mouse.up();
  await expect(page.getByText("Финиш!")).toBeVisible();
  await expect(page.getByRole("img", { name: "Звёзды 3/3" })).toBeVisible();
  await expect(page.getByText("Очки 20/20")).toBeVisible();
  await page.getByRole("button", { name: "Следующий уровень" }).click();
  await expect(page.getByRole("heading", { name: "Уровень 02" })).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Уровень 2", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Уровень 1", exact: true }),
  ).toHaveAccessibleDescription("Звёзды 3/3");
});

test("resets sensitivity on its own and preserves campaign records when resetting all settings", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("labyrinth-line.v1")) return;
    localStorage.setItem(
      "labyrinth-line.v1",
      JSON.stringify({
        version: 1,
        learned: true,
        best: { 1: { score: 0, seconds: 5 }, 2: { score: 20, seconds: 6 } },
        settings: { lang: "ru", sensitivity: 2.5, effects: 0.9, music: 0.8 },
      }),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  const sensitivity = page.getByRole("slider", {
    name: "Чувствительность мыши",
  });
  await expect(sensitivity).toHaveValue("2.5");
  await page.getByRole("button", { name: "Вернуть 1×" }).click();
  await expect(sensitivity).toHaveValue("1");
  await expect(page.getByRole("slider", { name: "Музыка" })).toHaveValue("0.8");
  await page.getByRole("button", { name: "Сбросить настройки" }).click();
  await expect(page.getByRole("slider", { name: "Музыка" })).toHaveValue("0.2");
  await expect(
    page.getByRole("slider", { name: "Звуковые эффекты" }),
  ).toHaveValue("0.5");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Уровень 1", exact: true }),
  ).toHaveAccessibleDescription("Звёзды 1/3");
  await expect(
    page.getByRole("button", { name: "Уровень 2", exact: true }),
  ).toHaveAccessibleDescription("Звёзды 2/3");
  await expect(
    page.getByRole("button", { name: "Уровень 3", exact: true }),
  ).toHaveAccessibleDescription("Звёзды 0/3");
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  await expect(sensitivity).toHaveValue("1");
});

for (const [width, height] of [
  [390, 844],
  [844, 390],
]) {
  test(`touch joystick in ${width}×${height}`, async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: true,
      isMobile: true,
      baseURL: "http://127.0.0.1:4175",
    });
    const canvas = await begin(page);
    const stick = page.getByLabel("Джойстик");
    await expect(stick).toBeInViewport();
    const rect = (await stick.boundingBox())!;
    expect(
      rect.y >= canvas.y + canvas.height || rect.x >= canvas.x + canvas.width,
    ).toBe(true);
    const cdp = await page.context().newCDPSession(page);
    const snapshot = () =>
      page
        .locator("canvas")
        .evaluate((el: HTMLCanvasElement) => el.toDataURL());
    const start = await snapshot();
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x: rect.x + rect.width / 2, y: rect.y + rect.height * 0.18 },
      ],
    });
    await expect.poll(snapshot).not.toBe(start);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchCancel",
      touchPoints: [],
    });
    const stopped = await snapshot();
    await page.waitForTimeout(120);
    expect(await snapshot()).toBe(stopped);
    await expect(page.getByRole("status")).toBeHidden();
    await page.close();
  });
}

test("the mine-side coin is optional for finishing and earns the third star", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "labyrinth-line.v1",
      JSON.stringify({
        version: 1,
        learned: true,
        best: Object.fromEntries(
          [1, 2, 3, 4, 5].map((level) => [level, { score: 0, seconds: 5 }]),
        ),
        settings: { lang: "ru", sensitivity: 1, effects: 0.5, music: 0.2 },
      }),
    );
  });
  await page.goto("/");
  const level = page.getByRole("button", { name: "Уровень 6", exact: true });
  await level.click();
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
  const rect = (await canvas.boundingBox())!;

  async function drive(waypoints: number[][]) {
    const startX = rect.x + 95;
    const startY = rect.y + rect.height - 70;
    const scale = rect.width / 720;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await expect
      .poll(() => page.evaluate(() => !!document.pointerLockElement))
      .toBe(true);
    for (const [x, y] of waypoints) {
      // Level 6 inverts the vertical axis.
      await page.mouse.move(
        Math.round(startX + (x - 80) * scale),
        Math.round(startY - (y - 70) * scale),
        { steps: 8 },
      );
    }
    await page.mouse.up();
    await expect(page.getByText("Финиш!")).toBeVisible();
  }

  const exit = [
    [304, 350],
    [304, 126],
    [584, 126],
    [584, 350],
  ];
  await drive([[80, 350], ...exit]);
  await expect(page.getByRole("img", { name: "Звёзды 2/3" })).toBeVisible();
  await expect(page.getByText("Очки 20/30")).toBeVisible();

  await page.getByRole("button", { name: "Ещё раз", exact: true }).click();
  await drive([
    [80, 350],
    [257, 350],
    [257, 371],
    [224, 371],
    [257, 371],
    [257, 350],
    ...exit,
  ]);
  await expect(page.getByRole("img", { name: "Звёзды 3/3" })).toBeVisible();
  await expect(page.getByText("Очки 30/30")).toBeVisible();

  await page
    .getByRole("button", { name: "← Карта уровней", exact: true })
    .click();
  await expect(level).toHaveAccessibleDescription("Звёзды 3/3");
});

test("the trace shows the path and clears on a new attempt", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLElement.prototype, "requestPointerLock", {
      value: undefined,
    });
  });
  const rect = await begin(page);
  const marker = page.locator("canvas");
  const pixelOnPath = () =>
    marker.evaluate((canvas: HTMLCanvasElement) =>
      Array.from(canvas.getContext("2d")!.getImageData(80, 252, 1, 1).data),
    );
  const before = await pixelOnPath();
  const trail = page.getByRole("button", { name: "След", exact: true });
  await expect(trail).toHaveAttribute("aria-pressed", "true");
  const x = rect.x + rect.width * 0.4;
  const y = rect.y + rect.height * 0.5;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - (84 * rect.width) / 720, { steps: 10 });
  await expect.poll(pixelOnPath).not.toEqual(before);
  await page.mouse.up();
  await expect.poll(pixelOnPath).toEqual(before);
  await trail.click();
  await expect(trail).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await expect(trail).toHaveAttribute("aria-pressed", "false");
});
