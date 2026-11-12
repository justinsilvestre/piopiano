import { addPieces, fixture } from "./add-pieces";
import { startMode } from "./piece-page";
import { expect, type Page, test } from "./without-built-ins";

/** The keys of "Little Study" in step order, for both hands. */
const bothHands = [[60, 48], [62], [64], [65], [67, 43], [64, 48], [60, 48]];

/** Adds two pieces and learns one of them, then returns to Home. */
async function practiceLittleStudy(page: Page) {
  await addPieces(page, [fixture("little-study"), fixture("chord-study")]);
  await page.getByRole("link", { name: "Little Study" }).click();
  await expect(page.getByText("m. 1–3")).toBeVisible();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C3 C4")).toBeVisible();
  for (const chord of bothHands)
    for (const midi of chord) {
      await page.evaluate((note) => window.piopiano.noteOn(note), midi);
      await page.evaluate((note) => window.piopiano.noteOff(note), midi);
    }
  await page.getByRole("button", { name: "Back to score" }).click();
  await page.getByRole("link", { name: "‹ Home" }).click();
}

async function chooseList(page: Page, current: string, list: string) {
  await page.getByRole("button", { name: current, exact: true }).click();
  await page.getByRole("menuitemradio", { name: list }).click();
}

/** The list Home was last set to show, as stored, so that a test can wait for it to be saved before reloading. */
function storedHomeList(page: Page): Promise<string | undefined> {
  return page.evaluate(
    () =>
      new Promise<string | undefined>((resolve) => {
        const opened = indexedDB.open("piopiano");
        opened.onsuccess = () => {
          const request = opened.result
            .transaction("settings")
            .objectStore("settings")
            .getAll();
          request.onsuccess = () =>
            resolve(
              request.result.find((value) => value?.homeList !== undefined)
                ?.homeList,
            );
        };
      }),
  );
}

test.describe("Home on a first visit", () => {
  test("shows a welcome", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Welcome to Piopiano" }),
    ).toBeVisible();
  });

  test("leads to the Library when a search is typed", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("searchbox", { name: "Search titles and composers" })
      .fill("Study");
    await expect(page).toHaveURL(/\/library\?.*q=Study/);
  });

  test("links to sight-reading training", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("link", { name: "Start sight-reading training" })
      .click();
    await expect(page).toHaveURL(/\/sight-reading$/);
  });
});

test.describe("Home's list of pieces", () => {
  test.describe("once a piece has been practiced", () => {
    test("is headed Recently practiced", async ({ page }) => {
      await practiceLittleStudy(page);
      await expect(
        page.getByRole("button", { name: "Recently practiced", exact: true }),
      ).toBeVisible();
    });
  });

  test.describe("when Best scores is chosen", () => {
    test.beforeEach(async ({ page }) => {
      await practiceLittleStudy(page);
      await chooseList(page, "Recently practiced", "Best scores");
    });

    test("is headed Best scores", async ({ page }) => {
      await expect(
        page.getByRole("button", { name: "Best scores", exact: true }),
      ).toBeVisible();
    });

    test("is still headed Best scores after a reload", async ({ page }) => {
      await expect.poll(() => storedHomeList(page)).toBe("best");
      await page.reload();
      await expect(
        page.getByRole("button", { name: "Best scores", exact: true }),
      ).toBeVisible();
    });
  });
});
