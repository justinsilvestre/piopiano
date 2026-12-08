import path from "node:path";
import { addPieces } from "./add-pieces";
import { openSectionDetails, startMode } from "./piece-page";
import { expect, type Page, test } from "./without-built-ins";

const littleStudy = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);

/** The keys of "Little Study" in step order, for both hands, with a wrong key before the first step of measures 1 and 3. */
const keysWithMistakes = [
  [61],
  [60, 48],
  [62],
  [64],
  [65],
  [67, 43],
  [64, 48],
  [70],
  [60, 48],
];

async function play(page: Page, midi: number) {
  await page.evaluate((note) => window.piopiano.noteOn(note), midi);
  await page.evaluate((note) => window.piopiano.noteOff(note), midi);
}

/** The measures outlined on the score for their mistakes. */
function outlinedMeasures(page: Page) {
  return page.locator(".score-sheet-measure.has-mistakes");
}

test("a Learn run with wrong notes names their measures and outlines them on the score", async ({
  page,
}) => {
  await addPieces(page, littleStudy);
  await page.getByRole("link", { name: /Little Study/ }).click();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C3 C4")).toBeVisible();
  for (const chord of keysWithMistakes)
    for (const midi of chord) await play(page, midi);

  const summary = page.getByRole("dialog", { name: "Learn summary" });
  await expect(summary.getByText("Mistakes in measures 1 and 3")).toBeVisible();
  await summary.getByRole("button", { name: "Back to score" }).click();

  await expect(
    page.getByRole("button", { name: "Measure 1, 1 mistake" }),
  ).toBeVisible();
  await expect(outlinedMeasures(page)).toHaveCount(2);
  await expect(page.locator(".note-marked")).not.toHaveCount(0);

  await startMode(page, "Learn");
  await expect(outlinedMeasures(page)).toHaveCount(0);
  await page.keyboard.press("Escape");

  await openSectionDetails(page, "Whole piece");
  await page.getByRole("button", { name: /^Show mistakes from / }).click();
  await expect(outlinedMeasures(page)).toHaveCount(2);
});
