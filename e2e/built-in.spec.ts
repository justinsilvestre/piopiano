import path from "node:path";
import { expect, type Page, test } from "@playwright/test";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);
const minuet = "Minuet in G major, BWV Anh. 114";

/**
 * The short built-in pieces these tests ship, unless the first launch is being measured.
 * Analysing all of them in the background would hold up the page and the tests running alongside.
 */
const SHIPPED_IN_TESTS = [
  "bach-minuet-in-g-bwv-anh-114",
  "chopin-prelude-op28-7",
  "chopin-prelude-op28-20",
];

test.beforeEach(async ({ page }) => {
  if (process.env.MEASURE_BUILT_INS) return;
  await page.route("**/built-in/manifest.json", async (route) => {
    const response = await route.fetch();
    const entries: { id: string }[] = await response.json();
    await route.fulfill({
      response,
      json: entries.filter((entry) => SHIPPED_IN_TESTS.includes(entry.id)),
    });
  });
});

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

test("choosing a genre and period filters built-in pieces like the user's own", async ({
  page,
}) => {
  await page.goto("/");
  const filters = page.locator(".library-filters");
  await filters.getByLabel("Genre").selectOption({ label: "Classical" });
  await filters
    .getByLabel("Period")
    .selectOption({ label: "Baroque (until about 1750)" });
  const builtIns = page.getByRole("region", { name: "Built-in pieces" });
  await expect(builtIns.getByRole("link")).toHaveText([new RegExp(minuet)]);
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

test("a daily set limited to the user's own pieces says when too few of them fit", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("link", { name: "Start sight-reading training" })
    .click();
  await page.getByRole("button", { name: /^Level 1\b/ }).click();
  await page.getByRole("button", { name: "Options" }).click();
  await page
    .getByRole("group", { name: "Sources" })
    .getByRole("button", { name: "Own pieces only" })
    .click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(
    page.getByText(/Too few passages from your own pieces/),
  ).toBeVisible();
});

/** Ships every built-in piece. Without their shipped analyses, preparing them would take minutes. */
test("sight-reading draws on the shipped analyses without preparing the built-in pieces", async ({
  page,
}) => {
  await page.route("**/built-in/manifest.json", (route) => route.continue());
  await page.goto("/");
  await page
    .getByRole("link", { name: "Start sight-reading training" })
    .click();
  await page.getByRole("button", { name: /^Level 1\b/ }).click();
  await expect(
    page.getByRole("button", { name: "Start", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".preparing-note")).toHaveCount(0);
});

test("a daily set is chosen from the shipped exercise index", async ({
  page,
}) => {
  await page.route("**/built-in/manifest.json", (route) => route.continue());
  await page.goto("/");
  await page
    .getByRole("link", { name: "Start sight-reading training" })
    .click();
  await page.getByRole("button", { name: /^Level 1\b/ }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText(/^1 of \d+ · /)).toBeVisible();
});

test("the exercise index is not read before sight-reading needs it", async ({
  page,
}) => {
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: new RegExp(minuet) }),
  ).toBeVisible();
  expect(
    requested.filter((url) => url.endsWith("/exercise-index.json")),
  ).toEqual([]);
});

/**
 * Measures how long a launch takes to analyse every built-in piece when no analyses are shipped, and lists the pieces that fail.
 * It takes minutes, so it runs only when `MEASURE_BUILT_INS` is set.
 */
test("every built-in piece is analysed on a launch without shipped analyses", async ({
  page,
}) => {
  test.skip(!process.env.MEASURE_BUILT_INS, "set MEASURE_BUILT_INS to run");
  test.setTimeout(30 * 60 * 1000);
  await page.route("**/built-in/piece-levels.json", (route) =>
    route.fulfill({ status: 404 }),
  );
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
