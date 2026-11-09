import fs from "node:fs";
import path from "node:path";
import { expect, test } from "./without-built-ins";

/**
 * Checks that suggested sections appear quickly in the app, on the longest pieces of the local phrase reference set.
 * How well the suggestions match the experts' phrases is measured outside the browser, by `npm run bench:references`.
 * The tests are skipped when the set is missing.
 */
const folder = path.join(
  import.meta.dirname,
  "..",
  "benchmarks",
  "reference-scores",
  "phrases",
);
/** The longest piece, in measures, whose suggestions must appear within a second. */
const measuresForTiming = 200;
const piecesTimed = 4;

const longestPieces = (fs.existsSync(folder) ? fs.readdirSync(folder) : [])
  .filter((name) => fs.existsSync(path.join(folder, name, "phrases.json")))
  .map((name) => ({
    name,
    measureCount: JSON.parse(
      fs.readFileSync(path.join(folder, name, "phrases.json"), "utf8"),
    ).measureCount as number,
  }))
  .filter((piece) => piece.measureCount <= measuresForTiming)
  .sort((a, b) => b.measureCount - a.measureCount)
  .slice(0, piecesTimed);

test.skip(longestPieces.length === 0, "phrase reference set not present");

for (const { name, measureCount } of longestPieces) {
  test(`suggestions for ${name} (${measureCount} measures) appear within a second`, async ({
    page,
  }) => {
    await page.goto("/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Add your first piece" }).click();
    await (await chooser).setFiles(path.join(folder, name, "score.musicxml"));
    await page.locator('a[href^="/piece/"]').first().click();
    const sections = page.getByRole("button", { name: /Section/ });
    await expect(sections).toBeEnabled({ timeout: 60_000 });
    await sections.click();
    const millis = await page
      .getByRole("button", { name: "Suggest sections" })
      .evaluate(timeUntilShown);
    expect(millis).toBeLessThan(1000);
  });
}

/**
 * Clicks a button and measures, in the page, how long it takes until the next frame has been drawn.
 * The app works out suggestions while handling the click and shows them in the next frame.
 */
async function timeUntilShown(button: HTMLElement) {
  const started = performance.now();
  button.click();
  await new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  );
  return performance.now() - started;
}
