import path from "node:path";
import { expect, type Page, test } from "@playwright/test";

const fixtures = ["little-rondo", "little-study", "first-reading"].map((name) =>
  path.join(import.meta.dirname, "fixtures", `${name}.musicxml`),
);

async function addFixtures(page: Page) {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(fixtures);
  await expect(page.getByRole("link", { name: /Little Rondo/ })).toBeVisible();
  await expect.poll(() => storedAnalysisCount(page)).toBe(fixtures.length);
}

/** Pieces are analysed in the background; exercises can be chosen only from analysed pieces. */
function storedAnalysisCount(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const opened = indexedDB.open("piopiano");
        opened.onsuccess = () => {
          const counted = opened.result
            .transaction("analyses")
            .objectStore("analyses")
            .count();
          counted.onsuccess = () => resolve(counted.result);
        };
      }),
  );
}

test("a daily set read without striking a key records an exercise with no notes right", async ({
  page,
}) => {
  await addFixtures(page);
  await page
    .getByRole("link", { name: "Start sight-reading training" })
    .click();
  await page.getByRole("button", { name: /^Level 1\b/ }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();

  await expect(page.getByText(/^1 of \d+ · /)).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/\d+ s to look it over/);
  await page.getByRole("button", { name: "Start", exact: true }).click();

  // A one-measure count-in and four measures at a relaxed tempo.
  const result = page.getByRole("region", { name: "Result" });
  await expect(result).toBeVisible({ timeout: 20000 });
  await expect(result.locator(".exercise-score-notes")).toHaveText("0%");
  await expect(result.locator(".exercise-source")).toHaveText(
    /measures \d+–\d+/,
  );

  await page.getByRole("button", { name: "Next" }).click();
  await finishTheSet(page);
  await expect(page.getByText(/^[1-5] of 5 today$/)).toBeVisible();
});

/** Reads any remaining exercises of the set by skipping to their ends, until the sight-reading home is back. */
async function finishTheSet(page: Page) {
  for (let remaining = 4; remaining > 0; remaining--) {
    const start = page.getByRole("button", { name: "Start", exact: true });
    const home = page.getByRole("heading", { name: "Today" });
    await expect(start.or(home)).toBeVisible({ timeout: 10000 });
    if (await home.isVisible()) return;
    await start.click();
    await page.getByRole("button", { name: "Next" }).click({ timeout: 30000 });
  }
}
