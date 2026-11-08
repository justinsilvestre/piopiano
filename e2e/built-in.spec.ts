import path from "node:path";
import { expect, type Page, test } from "@playwright/test";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);
const minuet = "Minuet in G major, BWV Anh. 114";

async function addFixture(page: Page) {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(fixture);
}

test("built-in pieces are listed after the user's own pieces", async ({
  page,
}) => {
  await addFixture(page);
  await expect(page.locator(".piece-link .piece-title").first()).toHaveText(
    "Little Study",
  );
  await expect(
    page
      .getByRole("region", { name: "Built-in pieces" })
      .getByRole("link", { name: new RegExp(minuet) }),
  ).toBeVisible();
});

test("a search finds built-in pieces like the user's own", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("searchbox", { name: "Search pieces" })
    .fill("BWV Anh. 114");
  await expect(page.locator(".piece-link")).toHaveCount(1);
});

test("a built-in piece offers no way to edit or delete it", async ({
  page,
}) => {
  await page.goto("/");
  const builtIns = page.getByRole("region", { name: "Built-in pieces" });
  await expect(builtIns.getByRole("link").first()).toBeVisible();
  await expect(
    builtIns.getByRole("button", { name: /Edit details|Delete/ }),
  ).toHaveCount(0);
});

test("a built-in piece opens, renders, and names its edition's source and license", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: new RegExp(minuet) }).click();
  await expect(page.getByRole("heading", { name: minuet })).toBeVisible();
  await expect(page.locator("score-sheet svg").first()).toBeVisible({
    timeout: 20000,
  });
  await expect(
    page.getByRole("link", { name: "Source of this edition" }),
  ).toHaveAttribute("href", /musetrainer/);
  await expect(page.locator(".piece-edition")).toContainText("Public domain");
});

/**
 * Measures how long the first launch takes to analyse every built-in piece, and lists the pieces that fail.
 * It takes minutes, so it runs only when `MEASURE_BUILT_INS` is set.
 */
test("every built-in piece is analysed on first launch", async ({ page }) => {
  test.skip(!process.env.MEASURE_BUILT_INS, "set MEASURE_BUILT_INS to run");
  test.setTimeout(30 * 60 * 1000);
  const failures: string[] = [];
  page.on("console", (message) => {
    if (message.text().startsWith("Could not analyse"))
      failures.push(message.text());
  });
  const started = Date.now();
  await page.goto("/");
  await expect
    .poll(async () => (await analysisCount(page)) + failures.length, {
      timeout: 30 * 60 * 1000,
      intervals: [2000],
    })
    .toBe(100);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(
    `Analysed ${await analysisCount(page)} built-in pieces in ${seconds} s; failures: ${failures.join("; ") || "none"}`,
  );
  expect(failures).toEqual([]);
});

function analysisCount(page: Page): Promise<number> {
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
