import path from "node:path";
import { addPieces } from "./add-pieces";
import { openSectionMenu } from "./piece-page";
import { expect, type Page, test } from "./without-built-ins";

const fixtures = path.join(import.meta.dirname, "fixtures");

async function openSuggestions(page: Page, file: string, title: RegExp) {
  await addPieces(page, path.join(fixtures, file));
  await page.getByRole("link", { name: title }).click();
  await openSectionMenu(page);
  await page.getByRole("button", { name: "Suggest sections" }).click();
}

function openRondoSuggestions(page: Page) {
  return openSuggestions(page, "little-rondo.musicxml", /Little Rondo/);
}

function suggestion(page: Page, name: string) {
  return page
    .locator(".suggestion-row")
    .filter({ has: page.locator(".section-name", { hasText: name }) });
}

function ownSectionNames(page: Page) {
  return page.locator(".outline-row .section-name");
}

test.describe("Section suggestions", () => {
  test("are named after their material and key", async ({ page }) => {
    await openRondoSuggestions(page);
    await expect(page.locator(".suggestion-row .section-name")).toHaveText([
      "A in C major",
      "B in A minor",
      "A′ in G major",
      "A in C major",
    ]);
  });

  test("give the reason for where each begins", async ({ page }) => {
    await openRondoSuggestions(page);
    await expect(
      suggestion(page, "A′ in G major").locator(".suggestion-reason"),
    ).toHaveText("Measures 1–4 return here, in G major");
  });

  test("begin after a cadence", async ({ page }) => {
    await openRondoSuggestions(page);
    await expect(
      suggestion(page, "B in A minor").locator(".suggestion-reason"),
    ).toContainText("Begins after a cadence in C major");
  });

  test("are marked on the score where they begin", async ({ page }) => {
    await openRondoSuggestions(page);
    await expect(
      page.getByRole("button", { name: "Measure 9", exact: true }),
    ).toHaveAttribute("data-suggestion", "A′");
  });

  test("become ordinary sections when kept", async ({ page }) => {
    await openRondoSuggestions(page);
    await suggestion(page, "B in A minor")
      .getByRole("button", { name: "Keep" })
      .click();
    await expect(ownSectionNames(page)).toHaveText([
      "Whole piece",
      "B in A minor",
    ]);
  });

  test("all become sections when all are kept", async ({ page }) => {
    await openRondoSuggestions(page);
    await page.getByRole("button", { name: "Keep all" }).click();
    await expect(ownSectionNames(page)).toHaveCount(5);
  });

  test("are kept with the changes made before keeping", async ({ page }) => {
    await openRondoSuggestions(page);
    await suggestion(page, "B in A minor")
      .getByRole("button", { name: "Edit" })
      .click();
    await page.getByLabel("Name").fill("Middle part");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(ownSectionNames(page)).toHaveText([
      "Whole piece",
      "Middle part",
    ]);
  });

  test("point out where they start where the user's own section does", async ({
    page,
  }) => {
    await openRondoSuggestions(page);
    await suggestion(page, "B in A minor")
      .getByRole("button", { name: "Keep" })
      .click();
    await page.getByRole("button", { name: "Suggest sections" }).click();
    await expect(
      suggestion(page, "B in A minor").locator(".suggestion-match"),
    ).toHaveText("Same as your section “B in A minor”");
  });

  test("are no longer marked on the score once dismissed", async ({ page }) => {
    await openRondoSuggestions(page);
    await suggestion(page, "B in A minor")
      .getByRole("button", { name: "Dismiss" })
      .click();
    await expect(
      page.getByRole("button", { name: "Measure 5", exact: true }),
    ).not.toHaveAttribute("data-suggestion");
  });

  test("say so when the score shows nothing to divide it by", async ({
    page,
  }) => {
    await openSuggestions(page, "little-study.musicxml", /Little Study/);
    await expect(page.locator(".suggestions-empty")).toBeVisible();
  });

  test("are offered when the user taps a measure outside the selected section", async ({
    page,
  }) => {
    await openRondoSuggestions(page);
    await suggestion(page, "A in C major")
      .first()
      .locator("button")
      .first()
      .click();
    await page.getByRole("button", { name: "Measure 10", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Switch section" })
      .getByRole("button", { name: /^A′ in G major Suggested/ })
      .click();
    await expect(page.locator(".section-bar-name")).toHaveText(/^Measures 9–/);
  });
});
