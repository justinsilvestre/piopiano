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
