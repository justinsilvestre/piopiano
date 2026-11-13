import path from "node:path";
import { addPieces } from "./add-pieces";
import { expect, type Page, test } from "./without-built-ins";

const fixtures = ["little-rondo", "little-study", "first-reading"].map((name) =>
  path.join(import.meta.dirname, "fixtures", `${name}.musicxml`),
);

async function addFixtures(page: Page) {
  await addPieces(page, fixtures);
  await expect(page.getByRole("link", { name: /Little Rondo/ })).toBeVisible();
  await expect.poll(() => storedAnalysisCount(page)).toBe(fixtures.length);
}

/**
 * Pieces are analysed in the background; exercises can be chosen only from analysed pieces.
 * Built-in pieces are analysed too, so only the analyses of the user's own pieces are counted.
 */
function storedAnalysisCount(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const opened = indexedDB.open("piopiano");
        opened.onsuccess = () => {
          const tx = opened.result.transaction(["pieces", "analyses"]);
          const ids = tx.objectStore("pieces").getAllKeys();
          const analysed = tx.objectStore("analyses").getAllKeys();
          tx.oncomplete = () =>
            resolve(
              analysed.result.filter((id) => ids.result.includes(id)).length,
            );
        };
      }),
  );
}

test("a daily set read without striking a key while playing records an exercise with no notes right", async ({
  page,
}) => {
  await addFixtures(page);
  await page.goto("/sight-reading");
  await page.getByRole("button", { name: /^Level 1\b/ }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();

  await expect(page.getByText(/^1 of \d+ · /)).toBeVisible();
  await playKey(page, 60);
  await expect(page.getByRole("timer")).toHaveText(/\d+ s to look it over/);
  await page.getByRole("button", { name: "Start", exact: true }).click();

  // A one-measure count-in and four measures at a relaxed tempo.
  const result = page.getByRole("region", { name: "Result" });
  await expect(result).toBeVisible({ timeout: 20000 });
  await expect(result.locator(".exercise-score-notes")).toHaveText("0%");
  await expect(result.locator(".exercise-source")).toHaveText(
    /measures \d+–\d+/,
  );
  // Rests are drawn as note heads too, but only the notes carry marks.
  const notes = await page.evaluate(() => {
    const sheet = document.querySelector("score-sheet") as unknown as {
      xmlValue: string;
    };
    const score = new DOMParser().parseFromString(
      sheet.xmlValue,
      "application/xml",
    );
    return score.querySelectorAll("note:not(:has(rest))").length;
  });
  expect(notes).toBeGreaterThan(0);
  await expect(
    page.locator(".exercise-score .vf-notehead.note-marked"),
  ).toHaveCount(notes);

  await page.getByRole("button", { name: "Next" }).click();
  await finishTheSet(page);
  await expect(page.getByText(/^[1-5] of 5 today$/)).toBeVisible();
});

test("the first exercise waits for a key before showing its notation", async ({
  page,
}) => {
  await addFixtures(page);
  await page.goto("/sight-reading");
  await page.getByRole("button", { name: /^Level 1\b/ }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();

  await expect(page.locator(".exercise-keyboard-check")).toHaveText(
    /No keyboard is connected yet/,
  );
  await expect(page.getByRole("timer")).toHaveCount(0);
  await expect(page.locator("score-sheet svg")).not.toBeVisible();
  await playKey(page, 60);
  await expect(page.getByRole("timer")).toBeVisible();
});

test("the look phase confirms that the keyboard is heard", async ({ page }) => {
  await addFixtures(page);
  await page.goto("/sight-reading");
  await page.getByRole("button", { name: /^Level 1\b/ }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await playKey(page, 60);
  await expect(page.getByRole("timer")).toBeVisible();

  const inputCheck = page.locator(
    ".exercise-input-check > :not([aria-hidden])",
  );
  await playKey(page, 62);
  await expect(inputCheck).toHaveText("✓ Heard D4");
});

/** Plays a key on the simulated keyboard, which also lets the first exercise of a set go on to its notation. */
async function playKey(page: Page, midi: number) {
  await page.evaluate((note) => window.piopiano.noteOn(note), midi);
  await page.evaluate((note) => window.piopiano.noteOff(note), midi);
}

/** Reads any remaining exercises of the set by skipping to their ends, until the sight-reading home is back. */
async function finishTheSet(page: Page) {
  for (let remaining = 4; remaining > 0; remaining--) {
    const start = page.getByRole("button", { name: "Start", exact: true });
    const home = page.getByRole("heading", { name: "Today", level: 2 });
    await expect(start.or(home)).toBeVisible({ timeout: 10000 });
    if (await home.isVisible()) return;
    await start.click();
    await page.getByRole("button", { name: "Next" }).click({ timeout: 30000 });
  }
}
