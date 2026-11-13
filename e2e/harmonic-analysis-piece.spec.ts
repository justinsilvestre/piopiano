import { expect, type Page, test } from "./with-few-built-ins";

const minuet = "bach-minuet-in-g-bwv-anh-114";
/** Reading a piece's notes can take several seconds while other tests run alongside. */
const READING_TIMEOUT_MS = 30_000;

/** Opens the analysis of the minuet, which has 32 measures, and waits until its first measures are drawn with their notes marked. */
async function openMinuet(page: Page) {
  await page.goto(`/analysis/${minuet}`);
  await expect(page.getByText("Note 1 of 137")).toBeVisible({
    timeout: READING_TIMEOUT_MS,
  });
  await expect(page.locator(".analysis-event").first()).toBeVisible({
    timeout: READING_TIMEOUT_MS,
  });
}

test("a piece's page leads to its analysis", async ({ page }) => {
  await page.goto(`/piece/${minuet}`);
  await page.getByRole("link", { name: "Harmonic analysis" }).click();
  await expect(page.getByText("Note 1 of 137")).toBeVisible({
    timeout: READING_TIMEOUT_MS,
  });
});

test("a piece says that its readings cannot be worked out yet", async ({
  page,
}) => {
  await openMinuet(page);
  await expect(
    page.getByText(
      "The app cannot work out readings from a piece’s notes yet.",
    ),
  ).toBeVisible();
});

test("the next note of a piece is described in words", async ({ page }) => {
  await openMinuet(page);
  await page.getByRole("button", { name: "Next →" }).click();
  await expect(
    page.getByText("Measure 1, beat 2", { exact: true }),
  ).toBeVisible();
});

test("choosing a measure near the end of the measures drawn brings the next ones", async ({
  page,
}) => {
  await openMinuet(page);
  await page.getByRole("button", { name: "Measure 16", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Measure 28", exact: true }),
  ).toBeVisible();
});

test("the cursor keeps its place when the measures drawn change", async ({
  page,
}) => {
  await openMinuet(page);
  await page.getByRole("button", { name: "Measure 16", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Measure 28", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Measure 16, beat 1", { exact: true }),
  ).toBeVisible();
});

test("the end of a piece is reached in one step", async ({ page }) => {
  await openMinuet(page);
  await page.getByRole("button", { name: "End", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Measure 32", exact: true }),
  ).toBeVisible();
});
