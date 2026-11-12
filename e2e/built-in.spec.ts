import fs from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);
const minuet = "Minuet in G major, BWV Anh. 114";
const builtInCount = JSON.parse(
  fs.readFileSync(
    path.join(import.meta.dirname, "..", "public", "built-in", "manifest.json"),
    "utf8",
  ),
).length;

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

const builtInFolder = path.join(
  import.meta.dirname,
  "..",
  "public",
  "built-in",
);
const shippedGrades: Record<string, number | [number, ...unknown[]]> =
  JSON.parse(
    fs.readFileSync(path.join(builtInFolder, "piece-grades.json"), "utf8"),
  ).grades;
const titles: Record<string, string> = Object.fromEntries(
  JSON.parse(
    fs.readFileSync(path.join(builtInFolder, "manifest.json"), "utf8"),
  ).map((entry: { id: string; title: string }) => [entry.id, entry.title]),
);

/** The label of a built-in piece's shipped grade, as the library shows it. */
function shippedGradeLabel(pieceId: string): string {
  const entry = shippedGrades[pieceId];
  const grade = Array.isArray(entry) ? entry[0] : entry;
  return grade !== undefined && grade > 8 ? "Beyond Grade 8" : `Grade ${grade}`;
}

/** The titles of the pieces shipped in these tests whose grade has the given label, by title, as pieces never opened are listed. */
function titlesOfGrade(label: string): string[] {
  return SHIPPED_IN_TESTS.filter((id) => shippedGradeLabel(id) === label)
    .map((id) => titles[id] ?? id)
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
}

async function addFixture(page: Page) {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(fixture);
}

test("the collections are listed after the user's own pieces", async ({
  page,
}) => {
  await addFixture(page);
  await expect(
    page.getByRole("list", { name: "Your pieces" }).getByRole("link"),
  ).toHaveText([/Little Study/]);
  await expect(
    page
      .getByRole("region", { name: "Collections" })
      .getByRole("link", { name: /Bach: Notebook for Anna Magdalena Bach/ }),
  ).toContainText("1 piece · 0 practiced");
});

test("a collection opens from the library and lists its pieces in the order of the set", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Chopin: Preludes/ }).click();
  await expect(
    page.getByRole("heading", { name: "Chopin: Preludes" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("list", { name: "Pieces in this collection" })
      .locator(".piece-title"),
  ).toHaveText([
    "Prelude in A major, Op. 28 No. 7",
    "Prelude in C minor, Op. 28 No. 20",
  ]);
});

test("a piece opened from a collection joins the user's pieces in the library, with its collection's name", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("link", { name: /Bach: Notebook for Anna Magdalena Bach/ })
    .click();
  await page.getByRole("link", { name: new RegExp(minuet) }).click();
  await expect(page.getByRole("heading", { name: minuet })).toBeVisible();
  await page.getByRole("link", { name: "‹ Library" }).click();
  await expect(
    page.getByRole("list", { name: "Your pieces" }).getByRole("listitem"),
  ).toContainText([/Built in · Bach: Notebook for Anna Magdalena Bach/]);
});

test("a built-in piece links to its collection", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("searchbox", { name: "Search pieces" })
    .fill("BWV Anh. 114");
  await page.getByRole("link", { name: new RegExp(minuet) }).click();
  await page
    .getByRole("link", { name: "Bach: Notebook for Anna Magdalena Bach" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Bach: Notebook for Anna Magdalena Bach",
    }),
  ).toBeVisible();
});

test("choosing a composer shows only that composer's pieces", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator(".library-filters")
    .getByRole("combobox", { name: /^Composer/ })
    .selectOption({ label: "Chopin, Frédéric (2)" });
  await expect(
    page.getByRole("list", { name: "Matching pieces" }).locator(".piece-title"),
  ).toHaveText([
    "Prelude in A major, Op. 28 No. 7",
    "Prelude in C minor, Op. 28 No. 20",
  ]);
});

test("clearing the search and filters shows the collections again", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("searchbox", { name: "Search pieces" }).fill("Prelude");
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByRole("region", { name: "Collections" })).toBeVisible();
});

test("choosing a grade shows only the pieces of that grade", async ({
  page,
}) => {
  const grade = shippedGradeLabel("bach-minuet-in-g-bwv-anh-114");
  await page.goto("/");
  await page
    .locator(".library-filters")
    .getByRole("combobox", { name: "Grade" })
    .selectOption({ label: grade });
  await expect(
    page.getByRole("list", { name: "Matching pieces" }).locator(".piece-title"),
  ).toHaveText(titlesOfGrade(grade));
});

test("a built-in piece's row and page show its grade", async ({ page }) => {
  const grade = shippedGradeLabel("bach-minuet-in-g-bwv-anh-114");
  await page.goto("/collection/bach-anna-magdalena");
  const link = page.getByRole("link", { name: new RegExp(minuet) });
  await expect(link.locator(".piece-category")).toContainText(grade);
  await link.click();
  await expect(page.locator(".piece-grade .piece-fact-value")).toHaveText(
    grade,
  );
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
  await expect(
    page.getByRole("list", { name: "Matching pieces" }).getByRole("link"),
  ).toHaveText([new RegExp(minuet)]);
});

test("a built-in piece offers no way to edit or delete it", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("searchbox", { name: "Search pieces" }).fill("Prelude");
  const matching = page.getByRole("list", { name: "Matching pieces" });
  await expect(matching.getByRole("link").first()).toBeVisible();
  await expect(
    matching.getByRole("button", { name: /Edit details|Delete/ }),
  ).toHaveCount(0);
});

test("a built-in piece opens, renders, and names its edition's source and license", async ({
  page,
}) => {
  await page.goto("/collection/bach-anna-magdalena");
  await page.getByRole("link", { name: new RegExp(minuet) }).click();
  await expect(page.getByRole("heading", { name: minuet })).toBeVisible();
  await expect(page.locator("score-sheet svg").first()).toBeVisible({
    timeout: 20000,
  });
  await page.getByRole("button", { name: "About this piece" }).click();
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
    page.getByRole("link", { name: /Bach: Notebook for Anna Magdalena Bach/ }),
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
  await page.route("**/built-in/piece-grades.json", (route) =>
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
    .toBe(builtInCount);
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
