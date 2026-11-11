import path from "node:path";
import { expect, type Page, test } from "./without-built-ins";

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

test("the look phase confirms that the keyboard is heard", async ({ page }) => {
  await addFixtures(page);
  await page
    .getByRole("link", { name: "Start sight-reading training" })
    .click();
  await page.getByRole("button", { name: /^Level 1\b/ }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();

  const inputCheck = page.locator(
    ".exercise-input-check > :not([aria-hidden])",
  );
  await expect(inputCheck).toHaveText("Play any key to check your keyboard");
  await page.evaluate(() => window.piopiano.noteOn(60));
  await expect(inputCheck).toHaveText("✓ Heard C4");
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
