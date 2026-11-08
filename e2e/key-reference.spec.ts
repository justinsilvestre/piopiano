import fs from "node:fs";
import path from "node:path";
import references from "./key-reference.json" with { type: "json" };
import { expect, type Page, test } from "./without-built-ins";

/**
 * Checks the key the app works out for each score in a local reference set against its known key.
 * The scores are not in the repository, so each test is skipped where its score is missing.
 */
const scoresFolder = path.join(import.meta.dirname, "reference-scores");

async function shownPieceKey(page: Page, file: string) {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(file);
  await page.locator('a[href^="/piece/"]').first().click();
  await expect(page.getByRole("button", { name: "Change key" })).toBeVisible({
    timeout: 15_000,
  });
  const label = page.locator(".piece-key .key-label");
  return (await label.count()) > 0 ? await label.textContent() : "no key";
}

for (const { folder, key } of references) {
  const file = path.join(scoresFolder, folder, "score.mxl");
  test(`the key of ${folder} is worked out as ${key}`, async ({ page }) => {
    test.skip(!fs.existsSync(file), "reference score not present");
    expect(await shownPieceKey(page, file)).toBe(key);
  });
}
