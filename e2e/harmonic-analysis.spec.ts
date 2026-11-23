import { expect, type Page, test } from "./without-built-ins";

/** Opens the analysis and waits until the readings of the first note are drawn under the score. */
async function openAnalysis(page: Page) {
  await page.goto("/analysis");
  await expect(
    page.getByRole("button", { name: /^Key: C major, the home key\./ }).first(),
  ).toBeVisible();
}

test("the next note brings the readings it suggests under the score", async ({
  page,
}) => {
  await openAnalysis(page);
  await page.getByRole("button", { name: "Next →" }).click();
  await expect(
    page.getByRole("button", { name: /^Chords: C\./ }),
  ).toBeVisible();
});

test("the right arrow key steps to the next note", async ({ page }) => {
  await openAnalysis(page);
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByText("Measure 1, beat 2", { exact: true }),
  ).toBeVisible();
});

test("a note that changes nothing says so", async ({ page }) => {
  await openAnalysis(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByText("Nothing. This note fits how the music is already heard."),
  ).toBeVisible();
});

test("the changes to less likely readings come after the main ones, under their own heading", async ({
  page,
}) => {
  await openAnalysis(page);
  await expect(
    page.locator(".analysis-changes-others ~ .analysis-change-list"),
  ).toContainText("A minor");
});

test("choosing a reading shows the readings it competes with", async ({
  page,
}) => {
  await openAnalysis(page);
  await page.getByRole("button", { name: "End", exact: true }).click();
  await page
    .getByRole("button", {
      name: /^Key: G major, the dominant key\. The music changes key/,
    })
    .click();
  await expect(
    page.locator(".analysis-related", { hasText: "Competes with" }),
  ).toContainText("C major");
});

test("choosing a reading's bar follows the likeliest way of hearing the passage that takes it", async ({
  page,
}) => {
  await openAnalysis(page);
  await page.getByRole("button", { name: "Worked out by the app" }).click();
  await page.getByRole("button", { name: "End", exact: true }).click();
  const numeral = page.getByRole("button", { name: /^Numerals: G: viiø⁷\./ });
  await expect(numeral).toHaveCount(0);
  await page
    .locator(".analysis-lane", {
      has: page.locator(".analysis-lane-name", { hasText: /^Key$/ }),
    })
    .getByRole("button", { name: /^Show \d+ more$/ })
    .click();
  await page
    .getByRole("button", { name: /^Key: G major, the dominant key\./ })
    .click();
  await expect(numeral).toBeVisible();
});

test("choosing the chosen bar again lets go of it", async ({ page }) => {
  await openAnalysis(page);
  await page.getByRole("button", { name: "End", exact: true }).click();
  const key = page.getByRole("button", {
    name: /^Key: G major, the dominant key\. The music changes key/,
  });
  await key.click();
  await key.click();
  await expect(page.locator(".analysis-details")).not.toContainText(
    "Competes with",
  );
});

test("choosing an underlined term explains it", async ({ page }) => {
  await openAnalysis(page);
  for (let presses = 0; presses < 3; presses++)
    await page.keyboard.press("ArrowRight");
  await page
    .getByRole("button", { name: "triad: what it means" })
    .first()
    .click();
  await expect(page.getByRole("dialog", { name: "Triad" })).toContainText(
    "A chord of three notes",
  );
});

test("pressing Escape closes an explanation", async ({ page }) => {
  await openAnalysis(page);
  await page.getByRole("button", { name: "Numerals: what it means" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("choosing the same term again closes its explanation", async ({
  page,
}) => {
  await openAnalysis(page);
  const numerals = page.getByRole("button", {
    name: "Numerals: what it means",
  });
  await numerals.click();
  await numerals.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("pressing elsewhere closes an explanation", async ({ page }) => {
  await openAnalysis(page);
  await page.getByRole("button", { name: "Numerals: what it means" }).click();
  const popover = await page.getByRole("dialog").boundingBox();
  const viewport = page.viewportSize();
  await page.mouse.click(
    ((popover?.x ?? 0) + (popover?.width ?? 0) + (viewport?.width ?? 0)) / 2,
    popover?.y ?? 0,
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("choosing a row's name explains what the row shows", async ({ page }) => {
  await openAnalysis(page);
  await page.getByRole("button", { name: "Numerals: what it means" }).click();
  await expect(
    page.getByRole("dialog", { name: "Roman numeral" }),
  ).toContainText("A name for a chord by its place in the key");
});

test("the score stays in place as the cursor moves", async ({ page }) => {
  await openAnalysis(page);
  const score = page.locator(".analysis-score");
  const topAtFirst = (await score.boundingBox())?.y;
  await page.getByRole("button", { name: "End", exact: true }).click();
  await expect(page.getByText("Note 53 of 53")).toBeVisible();
  expect((await score.boundingBox())?.y).toBe(topAtFirst);
});

test("choosing a reading's bar shows a closer look in view", async ({
  page,
}) => {
  await openAnalysis(page);
  await page.getByRole("button", { name: "End", exact: true }).click();
  await page
    .getByRole("button", {
      name: /^Key: G major, the dominant key\. The music changes key/,
    })
    .click();
  await expect(
    page.locator(".analysis-details", { hasText: "Competes with" }),
  ).toBeInViewport();
});

test("the tension and next note rows stay hidden until asked for", async ({
  page,
}) => {
  await openAnalysis(page);
  await page.getByRole("button", { name: "Worked out by the app" }).click();
  const columns = page.getByRole("button", { name: /^Tension at/ });
  await expect(columns).toHaveCount(0);
  await page.getByLabel("Show tension and next-note rows").check();
  await expect(columns.first()).toBeVisible();
});

test("a cadence's name is shown whole in its bar", async ({ page }) => {
  await openAnalysis(page);
  await page.getByRole("button", { name: "End", exact: true }).click();
  const fitsItsBar = await page
    .getByRole("button", { name: /^Cadences: Perfect authentic cadence/ })
    .locator(".analysis-bar-label")
    .evaluate((label) => label.scrollWidth <= label.clientWidth);
  expect(fitsItsBar).toBe(true);
});
