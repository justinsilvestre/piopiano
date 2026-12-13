import path from "node:path";
import { addPieces } from "./add-pieces";
import { openSectionDetails, openSectionMenu } from "./piece-page";
import { expect, type Page, test } from "./without-built-ins";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "chord-study.musicxml",
);

/** Opens Chord Study divided at measure 9 into "Measures 1–8" and "Measures 9–24", with the first selected. */
async function openDividedAt9(page: Page) {
  await addPieces(page, fixture);
  await page.getByRole("link", { name: /Chord Study/ }).click();
  await openSectionDetails(page, "Whole piece");
  await page.getByRole("button", { name: "Divide" }).click();
  await page.getByRole("button", { name: "Measure 9", exact: true }).click();
  await page.getByRole("button", { name: "Create sections" }).click();
  await page.getByRole("button", { name: /^Measures 1–8/ }).click();
}

function sectionOffer(page: Page) {
  return page.getByRole("dialog", { name: "Switch section" });
}

test("dividing the whole piece creates a section for each part", async ({
  page,
}) => {
  await addPieces(page, fixture);
  await page.getByRole("link", { name: /Chord Study/ }).click();
  await openSectionDetails(page, "Whole piece");
  await page.getByRole("button", { name: "Divide" }).click();
  await page.getByRole("button", { name: "Measure 9", exact: true }).click();
  await page.getByRole("button", { name: "Measure 17", exact: true }).click();
  await page.getByRole("button", { name: "Create sections" }).click();
  await expect(
    page.locator(".section-name").filter({ hasText: /^Measures/ }),
  ).toHaveText(["Measures 1–8", "Measures 9–16", "Measures 17–24"]);
});

test("tapping a measure outside the selected section offers to switch to a section that includes it", async ({
  page,
}) => {
  await openDividedAt9(page);
  await page.getByRole("button", { name: "Measure 12", exact: true }).click();
  await sectionOffer(page)
    .getByRole("button", { name: /^Measures 9–24 Measures 9–24/ })
    .click();
  await expect(page.locator(".section-bar-name")).toHaveText("Measures 9–24");
});

test("the section offer can select a section with the cursor at its start", async ({
  page,
}) => {
  await openDividedAt9(page);
  await openSectionMenu(page);
  await page.getByRole("button", { name: /^Measures 9–24/ }).click();
  const startIndex = await page
    .locator("score-sheet")
    .getAttribute("cursor-index");
  await openSectionMenu(page);
  await page.getByRole("button", { name: /^Measures 1–8/ }).click();
  await page.getByRole("button", { name: "Measure 12", exact: true }).click();
  await sectionOffer(page)
    .getByRole("button", { name: "Measures 9–24 from measure 9" })
    .click();
  await expect(page.locator("score-sheet")).toHaveAttribute(
    "cursor-index",
    startIndex ?? "",
  );
});

test("the section offer offers the whole piece from measure 1", async ({
  page,
}) => {
  await openDividedAt9(page);
  await page.getByRole("button", { name: "Measure 12", exact: true }).click();
  await expect(
    sectionOffer(page).getByRole("button", {
      name: "Whole piece from measure 1",
    }),
  ).toHaveText("From m. 1");
});

test("the section offer does not offer to start a section from its start when the tapped measure is its start", async ({
  page,
}) => {
  await openDividedAt9(page);
  await page.getByRole("button", { name: "Measure 9", exact: true }).click();
  await expect(
    sectionOffer(page).getByRole("button", { name: /from measure/ }),
  ).toHaveText(["From m. 1"]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("the section offer keeps its buttons within the screen", async ({
    page,
  }) => {
    await openDividedAt9(page);
    await page.getByRole("button", { name: "Measure 12", exact: true }).click();
    const box = await sectionOffer(page)
      .getByRole("button", { name: "Measures 9–24 from measure 9" })
      .boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(375);
  });
});
