import path from "node:path";
import { addPieces } from "./add-pieces";
import { openSectionDetails, openSectionMenu } from "./piece-page";
import { expect, type Page, test } from "./without-built-ins";

const fixtures = path.join(import.meta.dirname, "fixtures");

async function openPiece(page: Page, file: string, title: RegExp) {
  await addPieces(page, path.join(fixtures, file));
  await page.getByRole("link", { name: title }).click();
}

async function askForSuggestions(page: Page) {
  await openSectionMenu(page);
  await page.getByRole("button", { name: "Suggest sections" }).click();
}

/** Opens Little Rondo, suggested as A (1–4), B (5–8), A′ (9–12), and A (13–16), and asks for suggestions. */
async function openRondoSuggestions(page: Page) {
  await openPiece(page, "little-rondo.musicxml", /Little Rondo/);
  await askForSuggestions(page);
}

function part(page: Page, name: string) {
  return page.locator(".division-part").filter({
    has: page.locator(".division-part-name", { hasText: name }),
  });
}

function measure(page: Page, number: number) {
  return page.getByRole("button", { name: `Measure ${number}`, exact: true });
}

function ownSectionNames(page: Page) {
  return page.locator(".outline-row .section-name");
}

test.describe("Section suggestions", () => {
  test("list each part named after its material and key", async ({ page }) => {
    await openRondoSuggestions(page);
    await expect(page.locator(".division-part-name")).toHaveText([
      "A in C major",
      "B in A minor",
      "A′ in G major",
      "A in C major",
    ]);
  });

  test("give the reason for where each part begins", async ({ page }) => {
    await openRondoSuggestions(page);
    await expect(
      part(page, "A′ in G major").locator(".division-part-note"),
    ).toHaveText("Measures 1–4 return here, in G major");
  });

  test("begin after a cadence", async ({ page }) => {
    await openRondoSuggestions(page);
    await expect(
      part(page, "B in A minor").locator(".division-part-note"),
    ).toContainText("Begins after a cadence in C major");
  });

  test("mark the score where each part begins, as when dividing", async ({
    page,
  }) => {
    await openRondoSuggestions(page);
    await expect(measure(page, 9)).toHaveClass(/division-start/);
  });

  test("show each part's letter beside its mark", async ({ page }) => {
    await openRondoSuggestions(page);
    await expect(measure(page, 9)).toHaveAttribute("data-suggestion", "A′");
  });

  test("cannot be played", async ({ page }) => {
    await openRondoSuggestions(page);
    await expect(page.getByRole("button", { name: "Start" })).toBeDisabled();
  });

  test("lose a mark tapped again, and the parts around it their names", async ({
    page,
  }) => {
    await openRondoSuggestions(page);
    await measure(page, 5).click();
    await expect(page.locator(".division-part-name")).toHaveText([
      "Measures 1–8",
      "A′ in G major",
      "A in C major",
    ]);
  });

  test("become a section for each part when finished", async ({ page }) => {
    await openRondoSuggestions(page);
    await page.getByRole("button", { name: "Create sections" }).click();
    await expect(ownSectionNames(page)).toHaveText([
      "Whole piece",
      "A in C major",
      "B in A minor",
      "A′ in G major",
      "A in C major",
    ]);
  });

  test("leave the sections unchanged when cancelled", async ({ page }) => {
    await openRondoSuggestions(page);
    await page.getByRole("button", { name: "Cancel" }).click();
    await openSectionMenu(page);
    await expect(ownSectionNames(page)).toHaveText(["Whole piece"]);
  });

  test("make no new section for a part the user already has", async ({
    page,
  }) => {
    await openPiece(page, "little-rondo.musicxml", /Little Rondo/);
    await openSectionDetails(page, "Whole piece");
    await page.getByRole("button", { name: "Divide" }).click();
    await measure(page, 5).click();
    await page.getByRole("button", { name: "Create sections" }).click();
    await page.getByRole("button", { name: "Suggest sections" }).click();
    await expect(
      part(page, "A in C major").first().locator(".division-part-note"),
    ).toContainText("Same as your section “Measures 1–4”, so no new section");
  });

  test("say so when the score shows nothing to divide it by", async ({
    page,
  }) => {
    await openPiece(page, "little-study.musicxml", /Little Study/);
    await askForSuggestions(page);
    await expect(page.locator(".suggestions-empty")).toBeVisible();
  });
});
