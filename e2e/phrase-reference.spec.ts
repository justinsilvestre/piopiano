import fs from "node:fs";
import path from "node:path";
import { type Browser, expect, test } from "@playwright/test";

/**
 * Checks suggested sections against expert phrase annotations in a local reference set of scores.
 * The scores are not in the repository; `e2e/build-phrase-reference.ts` builds the set from the DCML corpora.
 * The tests are skipped when the set is missing.
 */
const folder = path.join(import.meta.dirname, "reference-scores", "phrases");
const pieces = fs.existsSync(folder)
  ? fs
      .readdirSync(folder)
      .filter((name) =>
        ["phrases.json", "score.musicxml"].every((file) =>
          fs.existsSync(path.join(folder, name, file)),
        ),
      )
  : [];
const piecesAtOnce = 4;
/** Where each piece's suggested starts are written, for comparing runs. */
const resultsFolder = path.join(import.meta.dirname, "..", "test-results");
/** The longest piece, in measures, whose suggestions must appear within a second. */
const measuresForTiming = 200;

type Reference = { measureCount: number; phraseStarts: number[] };
type Result = Reference & { name: string; starts: number[]; millis: number };

/** Suggests sections for one reference piece, or returns why the piece could not be shown. */
async function suggest(
  browser: Browser,
  name: string,
): Promise<Result | string> {
  const reference: Reference = JSON.parse(
    fs.readFileSync(path.join(folder, name, "phrases.json"), "utf8"),
  );
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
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
    await page.locator(".suggestion-row, .suggestions-empty").first().waitFor();
    const starts = (
      await page
        .locator(".suggestion-row")
        .evaluateAll((rows) =>
          rows.map((row) => Number(row.getAttribute("data-start-position"))),
        )
    ).filter((start) => start > 0);
    return { ...reference, name, starts, millis };
  } catch (error) {
    const shownError = page.locator(".score-error p");
    if (await shownError.isVisible())
      return `${name}: ${await shownError.textContent()}`;
    return `${name}: ${error instanceof Error ? error.message.split("\n")[0] : error}`;
  } finally {
    await context.close();
  }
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

let results: Promise<Result[]> | undefined;

/**
 * Suggests sections for every reference piece, once for all the tests in this file.
 * Pieces that cannot be shown are listed and left out.
 */
function suggestAll(browser: Browser): Promise<Result[]> {
  results ??= (async () => {
    const found: (Result | string)[] = [];
    for (let start = 0; start < pieces.length; start += piecesAtOnce) {
      const batch = pieces.slice(start, start + piecesAtOnce);
      found.push(
        ...(await Promise.all(batch.map((name) => suggest(browser, name)))),
      );
    }
    const failures = found.filter((result) => typeof result === "string");
    if (failures.length > 0)
      console.log(
        `Left out, as they could not be shown:\n${failures.join("\n")}`,
      );
    const shown = found.filter((result) => typeof result !== "string");
    fs.mkdirSync(resultsFolder, { recursive: true });
    fs.writeFileSync(
      path.join(resultsFolder, "phrase-reference.json"),
      JSON.stringify(shown, null, 1),
    );
    return shown;
  })();
  return results;
}

function isNear(position: number, others: number[], tolerance: number) {
  return others.some((other) => Math.abs(other - position) <= tolerance);
}

/** The share of suggested section starts that fall on, or within `tolerance` measures of, an expert's phrase start. */
function precision(found: Result[], tolerance: number) {
  const starts = found.flatMap((result) =>
    result.starts.map((start) => isNear(start, result.phraseStarts, tolerance)),
  );
  return starts.filter(Boolean).length / Math.max(starts.length, 1);
}

/** The share of the experts' phrase starts that a suggested section starts on, or within `tolerance` measures of. */
function recall(found: Result[], tolerance: number) {
  const phrases = found.flatMap((result) =>
    result.phraseStarts.map((start) => isNear(start, result.starts, tolerance)),
  );
  return phrases.filter(Boolean).length / Math.max(phrases.length, 1);
}

function report(found: Result[]) {
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  console.log(
    [
      `${found.length} pieces, ${found.reduce((sum, result) => sum + result.starts.length, 0)} suggested starts`,
      `exact: ${percent(precision(found, 0))} precise, ${percent(recall(found, 0))} of phrase starts found`,
      `within one measure: ${percent(precision(found, 1))} precise, ${percent(recall(found, 1))} found`,
      `slowest: ${Math.round(Math.max(...found.map((result) => result.millis)))} ms`,
    ].join("\n"),
  );
}

test.describe("Suggested sections on the phrase reference set", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(pieces.length === 0, "phrase reference set not present");
  test.setTimeout(Math.max(pieces.length, 1) * 15_000);

  test("start exactly on a phrase start at least half the time", async ({
    browser,
  }) => {
    const found = await suggestAll(browser);
    report(found);
    expect(precision(found, 0)).toBeGreaterThanOrEqual(0.5);
  });

  test("start within one measure of a phrase start about two thirds of the time", async ({
    browser,
  }) => {
    expect(precision(await suggestAll(browser), 1)).toBeGreaterThanOrEqual(0.6);
  });

  test(`appear within a second for pieces of up to ${measuresForTiming} measures`, async ({
    browser,
  }) => {
    const slow = (await suggestAll(browser))
      .filter((result) => result.measureCount <= measuresForTiming)
      .filter((result) => result.millis > 1000)
      .map((result) => `${result.name} (${result.millis} ms)`);
    expect(slow).toEqual([]);
  });
});
