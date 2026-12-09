import { addPieces, fixture } from "./add-pieces";
import { expect, test } from "./without-built-ins";

test("the score scrolls a measure into view below the section bar when asked to reveal it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 560 });
  await addPieces(page, fixture("little-rondo"));
  await page.getByRole("link", { name: /Little Rondo/ }).click();
  const measure = page.getByRole("button", { name: /^Measure 16\b/ });
  await expect(measure).toBeAttached();

  await page
    .locator("score-sheet")
    .evaluate((sheet) => sheet.setAttribute("reveal-measure", "16@1"));

  await expect
    .poll(() =>
      page.evaluate(() => {
        const bar = document.querySelector("[data-sticky-header]");
        const box = document
          .querySelector('.score-sheet-measure[data-measure="16"]')
          ?.getBoundingClientRect();
        const dock = document.querySelector("[data-sticky-footer]");
        const barBottom = bar?.getBoundingClientRect().bottom ?? 0;
        const dockTop = dock?.getBoundingClientRect().top ?? window.innerHeight;
        return (
          box !== undefined && box.top >= barBottom && box.bottom <= dockTop
        );
      }),
    )
    .toBe(true);
});
