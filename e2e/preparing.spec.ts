import path from "node:path";
import { expect, type Page, test } from "./without-built-ins";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);

declare global {
  interface Window {
    preparingSightings: { shown: number; pageBehindInert: number };
  }
}

/**
 * Records every time the dialog is in the document, and whether the page behind it was inert then.
 * A piece can be prepared faster than a test can look, so the page watches for itself.
 */
function watchForPreparingDialog() {
  const sightings = { shown: 0, pageBehindInert: 0 };
  window.preparingSightings = sightings;
  let wasShown = false;
  new MutationObserver(() => {
    const dialog = document.querySelector(
      '[role="dialog"][aria-labelledby="preparing-heading"]',
    );
    const isShown = dialog !== null;
    if (isShown && !wasShown) {
      sightings.shown += 1;
      const behind = dialog
        .closest(".app-page")
        ?.querySelector(":scope > .app-page");
      if (behind?.hasAttribute("inert")) sightings.pageBehindInert += 1;
    }
    wasShown = isShown;
  }).observe(document, { subtree: true, childList: true, attributes: true });
}

const sightings = (page: Page) =>
  page.evaluate(() => window.preparingSightings);

async function addPieceFromFile(page: Page) {
  await page.addInitScript(watchForPreparingDialog);
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(fixture);
}

test.describe("preparing dialog after adding a piece from a file", () => {
  test("appears", async ({ page }) => {
    await addPieceFromFile(page);
    await expect
      .poll(async () => (await sightings(page)).shown)
      .toBeGreaterThan(0);
  });

  test("keeps the page behind it inert while it is shown", async ({ page }) => {
    await addPieceFromFile(page);
    await expect
      .poll(async () => (await sightings(page)).pageBehindInert)
      .toBeGreaterThan(0);
  });

  test("goes away on its own", async ({ page }) => {
    await addPieceFromFile(page);
    await expect(
      page.getByRole("dialog", { name: "Preparing your pieces" }),
    ).toHaveCount(0);
  });

  test("leaves the library usable", async ({ page }) => {
    await addPieceFromFile(page);
    await page.getByRole("link", { name: /Little Study/ }).click();
    await expect(page.getByText("m. 1–3")).toBeVisible();
  });
});
