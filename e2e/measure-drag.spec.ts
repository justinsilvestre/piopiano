import { addPieces, fixture } from "./add-pieces";
import { expect, type Page, test } from "./without-built-ins";

/** The middle of a measure's box on the score, in viewport pixels. */
async function middleOf(page: Page, measure: number) {
  const box = await page
    .locator(`.score-sheet-measure[data-measure="${measure}"]`)
    .boundingBox();
  if (!box) throw new Error(`Measure ${measure} is not on the page`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** The first measure drawn on a lower line of music than the given one. */
async function firstMeasureOnNextLine(page: Page, measure: number) {
  return page.evaluate((number) => {
    const boxes = [
      ...document.querySelectorAll<HTMLElement>(".score-sheet-measure"),
    ];
    const bottom = boxes
      .find((box) => box.dataset.measure === String(number))
      ?.getBoundingClientRect().bottom;
    const below = boxes.find(
      (box) => box.getBoundingClientRect().top >= (bottom ?? 0) - 1,
    );
    return Number(below?.dataset.measure);
  }, measure);
}

/** Waits until the score has gone half a second without laying out its measure boxes again, so that a touch stays on the box it started on. */
async function waitForSteadyMeasures(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const overlay = document.querySelector(".score-sheet-overlay");
        let timer = window.setTimeout(resolve, 500);
        new MutationObserver(() => {
          window.clearTimeout(timer);
          timer = window.setTimeout(resolve, 500);
        }).observe(overlay ?? document.body, { childList: true });
      }),
  );
}

/** Sends touches to the page as a finger on a touch screen would, one at a time. */
async function touchScreen(page: Page) {
  const session = await page.context().newCDPSession(page);
  return (
    type: "touchStart" | "touchMove" | "touchEnd",
    point: { x: number; y: number },
  ) =>
    session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [point],
    });
}

async function openLittleRondo(page: Page) {
  await page.setViewportSize({ width: 1000, height: 900 });
  await addPieces(page, fixture("little-rondo"));
  await page.getByRole("link", { name: /Little Rondo/ }).click();
  await expect(
    page.getByRole("button", { name: /^Measure 2\b/ }),
  ).toBeAttached();
}

test("dragging from a measure on one line to a measure on the next selects the measures between them", async ({
  page,
}) => {
  await openLittleRondo(page);
  const last = (await firstMeasureOnNextLine(page, 2)) + 1;
  const from = await middleOf(page, 2);
  const to = await middleOf(page, last);

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();

  await expect(page.locator(".section-bar-name")).toHaveText(
    `Measures 2–${last}`,
  );
});

test("a press on a measure that does not move moves the cursor there", async ({
  page,
}) => {
  await openLittleRondo(page);
  const at = await middleOf(page, 3);

  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.up();

  await expect(page.locator("score-sheet")).not.toHaveAttribute(
    "cursor-index",
    "0",
  );
});

test("pressing Escape while dragging leaves the selection as it was", async ({
  page,
}) => {
  await openLittleRondo(page);
  const from = await middleOf(page, 2);
  const to = await middleOf(page, 4);

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.keyboard.press("Escape");
  await page.mouse.up();

  await expect(page.locator(".section-bar-name")).toHaveText("Whole piece");
});

test("dragging outlines the measures passed over", async ({ page }) => {
  await openLittleRondo(page);
  const from = await middleOf(page, 2);
  const to = await middleOf(page, 4);

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 4 });

  await expect(page.locator(".score-sheet-measure.dragged")).toHaveCount(3);
});

test("dragging near the bottom of the window scrolls the score", async ({
  page,
}) => {
  await openLittleRondo(page);
  await page.setViewportSize({ width: 1000, height: 560 });
  const from = await middleOf(page, 2);
  const edge = await page.evaluate(
    () =>
      document.querySelector("[data-sticky-footer]")?.getBoundingClientRect()
        .top ?? window.innerHeight,
  );

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, edge - 5, { steps: 8 });

  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(100);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("holding a finger still on a measure and then dragging selects the measures between", async ({
    page,
  }) => {
    await openLittleRondo(page);
    await waitForSteadyMeasures(page);
    const from = await middleOf(page, 2);
    const to = await middleOf(page, 4);
    const touchAt = await touchScreen(page);

    await touchAt("touchStart", from);
    await page.waitForTimeout(700);
    for (let step = 1; step <= 6; step += 1)
      await touchAt("touchMove", {
        x: from.x + ((to.x - from.x) * step) / 6,
        y: from.y + ((to.y - from.y) * step) / 6,
      });
    await touchAt("touchEnd", to);

    await expect(page.locator(".section-bar-name")).toHaveText("Measures 2–4");
  });

  test("a swipe across measures without holding selects nothing", async ({
    page,
  }) => {
    await openLittleRondo(page);
    await waitForSteadyMeasures(page);
    const from = await middleOf(page, 2);
    const to = await middleOf(page, 4);
    const touchAt = await touchScreen(page);

    await touchAt("touchStart", from);
    for (let step = 1; step <= 6; step += 1)
      await touchAt("touchMove", {
        x: from.x + ((to.x - from.x) * step) / 6,
        y: from.y + ((to.y - from.y) * step) / 6,
      });
    await touchAt("touchEnd", to);

    await expect(page.locator(".section-bar-name")).toHaveText("Whole piece");
  });
});

/** A point in the gap between the line of music holding the given measure and the line below it, level with the measure. */
async function gapBelowLineOf(page: Page, measure: number) {
  const below = await firstMeasureOnNextLine(page, measure);
  const upper = await page
    .locator(`.score-sheet-measure[data-measure="${measure}"]`)
    .boundingBox();
  const lower = await page
    .locator(`.score-sheet-measure[data-measure="${below}"]`)
    .boundingBox();
  if (!upper || !lower) throw new Error("A line of music is not on the page");
  return {
    x: upper.x + upper.width / 2,
    y: (upper.y + upper.height + lower.y) / 2,
  };
}

async function selectedText(page: Page) {
  return page.evaluate(() => window.getSelection()?.toString());
}

test.describe("dragging with a mouse", () => {
  test("from between two lines of music across the score selects no text", async ({
    page,
  }) => {
    await openLittleRondo(page);
    const from = await gapBelowLineOf(page, 1);

    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 500, from.y, { steps: 8 });
    await page.mouse.up();

    expect(await selectedText(page)).toBe("");
  });

  test("across the piece's title still selects it", async ({ page }) => {
    await openLittleRondo(page);
    const title = await page.getByRole("heading", { level: 1 }).boundingBox();
    if (!title) throw new Error("The title is not on the page");
    const middle = title.y + title.height / 2;

    await page.mouse.move(title.x + 1, middle);
    await page.mouse.down();
    await page.mouse.move(title.x + title.width - 1, middle, { steps: 8 });
    await page.mouse.up();

    expect(await selectedText(page)).toContain("Little Rondo");
  });
});
