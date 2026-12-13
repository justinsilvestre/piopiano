import path from "node:path";
import { addPieces } from "./add-pieces";
import { chooseMode, openSectionDetails, startMode } from "./piece-page";
import { expect, type Page, test } from "./without-built-ins";

const littleStudy = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);

const eightBars = path.join(
  import.meta.dirname,
  "fixtures",
  "eight-bars.musicxml",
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
  await summary.getByRole("button", { name: "Close" }).click();

  await expect(
    page.getByRole("button", { name: "Measure 1, 1 mistake" }),
  ).toBeVisible();
  await expect(outlinedMeasures(page)).toHaveCount(2);
  await expect(page.locator(".score-sheet-ghost.is-wrong")).not.toHaveCount(0);

  await startMode(page, "Learn");
  await expect(outlinedMeasures(page)).toHaveCount(0);
  await page.keyboard.press("Escape");

  await openSectionDetails(page, "Whole piece");
  await page
    .getByRole("button", {
      name: /^Show mistakes from \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/,
    })
    .click();
  await expect(outlinedMeasures(page)).toHaveCount(2);
});

/** The keys of each measure of "Eight Bars", for both hands: a left-hand note with the first of four right-hand notes. */
function eightBarsMeasure(measure: number): number[][] {
  return measure % 2 === 1
    ? [[60, 48], [62], [64], [65]]
    : [[67, 43], [65], [64], [62]];
}

/** The keys of the given measures of "Eight Bars" with the chosen hands, one list per step. */
function eightBarsKeys(measures: readonly number[], hands: "Both" | "Right") {
  return measures
    .flatMap(eightBarsMeasure)
    .map((step) => (hands === "Both" ? step : step.slice(0, 1)));
}

async function playSteps(page: Page, steps: readonly (readonly number[])[]) {
  for (const step of steps) for (const midi of step) await play(page, midi);
}

test("a trouble spot is practiced with the hand that stumbled, then both hands, and put back into its section", async ({
  page,
}) => {
  await addPieces(page, eightBars);
  await page.getByRole("link", { name: /Eight Bars/ }).click();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C3 C4")).toBeVisible();
  await playSteps(page, eightBarsKeys([1, 2, 3, 4], "Both"));
  await playSteps(page, [
    [61, 63],
    ...eightBarsKeys([5], "Both"),
    [61, 63],
    ...eightBarsKeys([6, 7, 8], "Both"),
  ]);

  const summary = page.getByRole("dialog", { name: "Learn summary" });
  await expect(summary.getByText("Mistakes in measures 5 and 6")).toBeVisible();
  await summary.getByRole("button", { name: "Close" }).click();
  await page
    .getByRole("button", { name: "Practice measures 4–6 with the right hand" })
    .click();

  await expect(
    page.getByRole("button", { name: "Section: Measures 4–6" }),
  ).toBeVisible();
  await expect(page.getByText("Play: G4")).toBeVisible();
  await playSteps(page, [
    ...eightBarsKeys([4, 5, 6], "Right"),
    ...eightBarsKeys([7], "Right").slice(0, 1),
  ]);
  await expect(summary.getByText("New medal")).toHaveCount(0);
  await page.keyboard.press(" ");

  await expect(page.getByText("Play: G2 G4")).toBeVisible();
  await playSteps(page, [
    ...eightBarsKeys([4, 5, 6], "Both"),
    ...eightBarsKeys([7], "Both").slice(0, 1),
  ]);
  await summary
    .getByRole("button", { name: "Back to the whole piece" })
    .click();

  await expect(
    page.getByRole("button", { name: "Section: Whole piece" }),
  ).toBeVisible();
  await expect(page.getByText("Play: C3 C4")).toBeVisible();
  await playSteps(page, eightBarsKeys([3, 4, 5, 6, 7, 8], "Both"));
  await expect(
    summary.getByText("Learn · Whole piece, from measure 3"),
  ).toBeVisible();
  await expect(summary.getByText("New medal")).toHaveCount(0);

  await page.keyboard.press(" ");
  await expect(page.getByText("Play: C3 C4")).toBeVisible();
});

/** "Eight Bars" open after a Learn run with a wrong chord in each of measures 5 and 6, its summary closed. */
async function afterStumbleInFiveAndSix(page: Page) {
  await addPieces(page, eightBars);
  await page.getByRole("link", { name: /Eight Bars/ }).click();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C3 C4")).toBeVisible();
  await playSteps(page, eightBarsKeys([1, 2, 3, 4], "Both"));
  await playSteps(page, [
    [61, 63],
    ...eightBarsKeys([5], "Both"),
    [61, 63],
    ...eightBarsKeys([6, 7, 8], "Both"),
  ]);
  await page
    .getByRole("dialog", { name: "Learn summary" })
    .getByRole("button", { name: "Close" })
    .click();
}

/** Whether a measure lies fully between the section bar and the dock. */
function isInView(page: Page, measure: number) {
  return page.evaluate((number) => {
    const bar = document.querySelector("[data-sticky-header]");
    const dock = document.querySelector(".piece-dock-area");
    const box = document
      .querySelector(`.score-sheet-measure[data-measure="${number}"]`)
      ?.getBoundingClientRect();
    return (
      box !== undefined &&
      box.top >= (bar?.getBoundingClientRect().bottom ?? 0) &&
      box.bottom <= (dock?.getBoundingClientRect().top ?? window.innerHeight)
    );
  }, measure);
}

test("accepting a trouble spot waits for its first note with its mistakes still marked", async ({
  page,
}) => {
  await afterStumbleInFiveAndSix(page);
  await page
    .getByRole("button", { name: "Practice measures 4–6 with the right hand" })
    .click();

  await expect(page.getByText("Play: G4")).toBeVisible();
  await expect(outlinedMeasures(page)).toHaveCount(2);
  await play(page, 67);
  await expect(outlinedMeasures(page)).toHaveCount(0);
});

test("clearing a trouble spot brings back the mistakes and the offer", async ({
  page,
}) => {
  await afterStumbleInFiveAndSix(page);
  await page
    .getByRole("button", { name: "Practice measures 4–6 with the right hand" })
    .click();
  await page.getByRole("button", { name: "Clear" }).click();

  await expect(
    page.getByRole("button", { name: "Section: Whole piece" }),
  ).toBeVisible();
  await expect(outlinedMeasures(page)).toHaveCount(2);
  await expect(
    page.getByRole("button", {
      name: "Practice measures 4–6 with the right hand",
    }),
  ).toBeVisible();
});

test("showing an attempt's mistakes from a trouble spot scrolls them into view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 420 });
  await afterStumbleInFiveAndSix(page);
  await page
    .getByRole("button", { name: "Practice measures 4–6 with the right hand" })
    .click();
  await page.evaluate(() => window.scrollTo(0, 0));

  await openSectionDetails(page, "Whole piece");
  await page.getByRole("button", { name: /^Show mistakes from / }).click();

  await expect(
    page.getByRole("button", { name: "Section: Whole piece" }),
  ).toBeVisible();
  await expect.poll(() => isInView(page, 5)).toBe(true);
});

test("Space starts a run after the tempo was changed with the mouse", async ({
  page,
}) => {
  await addPieces(page, eightBars);
  await page.getByRole("link", { name: /Eight Bars/ }).click();
  await chooseMode(page, "Learn");
  await page.getByRole("button", { name: "Slower" }).click();
  await page.keyboard.press(" ");

  await expect(page.getByText("Play: C3 C4")).toBeVisible();
});

test("a run stopped partway marks its mistakes so far and records nothing", async ({
  page,
}) => {
  await addPieces(page, eightBars);
  await page.getByRole("link", { name: /Eight Bars/ }).click();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C3 C4")).toBeVisible();
  await playSteps(page, [...eightBarsKeys([1], "Both"), [61]]);
  await page.keyboard.press("Escape");

  await expect(page.getByRole("dialog", { name: "Learn summary" })).toHaveCount(
    0,
  );
  await expect(outlinedMeasures(page)).toHaveCount(1);
  await openSectionDetails(page, "Whole piece");
  await expect(page.getByText("Not practiced yet.")).toBeVisible();
});

/** "Eight Bars" in a Learn run that has played measures 1 to 4 and struck three wrong keys at the start of measure 5. */
async function stumblingInFive(page: Page) {
  await addPieces(page, eightBars);
  await page.getByRole("link", { name: /Eight Bars/ }).click();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C3 C4")).toBeVisible();
  await playSteps(page, eightBarsKeys([1, 2, 3, 4], "Both"));
  await playSteps(page, [[61, 63, 66]]);
}

test("a stumble during a Learn run is offered for practice at once", async ({
  page,
}) => {
  await stumblingInFive(page);
  await page
    .getByRole("button", {
      name: "Stuck? Practice measures 4–5 with the right hand",
    })
    .click();

  await expect(
    page.getByRole("button", { name: "Section: Measures 4–5" }),
  ).toBeVisible();
  await expect(page.getByText("Play: G4")).toBeVisible();
  await expect(outlinedMeasures(page)).toHaveCount(1);
});

test("a stumble's offer keeps to one row beside the notes to play on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await stumblingInFive(page);
  const offer = page.getByRole("button", { name: /^Stuck\?/ });
  await expect(
    offer.getByText("Stuck? Measures 4–5, right hand"),
  ).toBeVisible();
  const offerBox = await offer.boundingBox();
  const pendingBox = await page.locator(".practice-pending").boundingBox();
  const middle = (box: { y: number; height: number } | null) =>
    (box?.y ?? 0) + (box?.height ?? 0) / 2;

  expect(Math.abs(middle(offerBox) - middle(pendingBox))).toBeLessThan(4);
});

test("a stumble's offer goes away once the run plays on past the next measure", async ({
  page,
}) => {
  await stumblingInFive(page);
  const offer = page.getByRole("button", { name: /^Stuck\?/ });
  await expect(offer).toBeVisible();
  const throughSix = eightBarsKeys([5, 6], "Both");
  await playSteps(page, throughSix.slice(0, -1));
  await expect(offer).toBeVisible();
  await playSteps(page, throughSix.slice(-1));

  await expect(offer).toHaveCount(0);
});

test("mastering a trouble spot within a trouble spot leads back to the larger one", async ({
  page,
}) => {
  await addPieces(page, eightBars);
  await page.getByRole("link", { name: /Eight Bars/ }).click();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C3 C4")).toBeVisible();
  await playSteps(page, [
    ...eightBarsKeys([1, 2, 3], "Both"),
    [61, 63],
    ...eightBarsKeys([4], "Both"),
    [61, 63],
    ...eightBarsKeys([5], "Both"),
    [61, 63],
    ...eightBarsKeys([6, 7, 8], "Both"),
  ]);
  const summary = page.getByRole("dialog", { name: "Learn summary" });
  await summary.getByRole("button", { name: "Close" }).click();
  await page
    .getByRole("button", { name: "Practice measures 3–6 with the right hand" })
    .click();

  await expect(page.getByText("Play: C4")).toBeVisible();
  await playSteps(page, [
    ...eightBarsKeys([3, 4], "Right"),
    [61, 63],
    ...eightBarsKeys([5, 6], "Right"),
    ...eightBarsKeys([7], "Right").slice(0, 1),
  ]);
  await summary.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Practice measures 4–5" }).click();

  await expect(
    page.getByRole("button", { name: "Section: Measures 4–5" }),
  ).toBeVisible();
  await expect(page.getByText("Play: G4")).toBeVisible();
  await playSteps(page, [
    ...eightBarsKeys([4, 5], "Right"),
    ...eightBarsKeys([6], "Right").slice(0, 1),
  ]);
  await summary.getByRole("button", { name: "Back to measures 3–6" }).click();

  await expect(
    page.getByRole("button", { name: "Section: Measures 3–6" }),
  ).toBeVisible();
  await expect(page.getByText("Play: C4")).toBeVisible();
});
