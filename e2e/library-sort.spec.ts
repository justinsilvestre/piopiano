import { addPieces, fixture } from "./add-pieces";
import { expect, type Page, test } from "./without-built-ins";

function listedTitles(page: Page) {
  return page.getByRole("list", { name: "Pieces" }).getByRole("link");
}

/** Adds Little Study and then Chord Study, and opens Little Study, so that it is the most recently opened. */
async function addTwoAndOpenTheFirst(page: Page) {
  await addPieces(page, fixture("little-study"));
  await expect(page.getByRole("link", { name: "Little Study" })).toBeVisible();
  await addPieces(page, fixture("chord-study"));
  await expect(listedTitles(page)).toHaveText(["Chord Study", "Little Study"]);
  await page.getByRole("link", { name: "Little Study" }).click();
  await expect(page).toHaveURL(/\/piece\//);
  await page.goto("/library?pieces=yours&view=pieces&sort=opened");
  await expect(listedTitles(page)).toHaveText(["Little Study", "Chord Study"]);
}

async function chooseSort(page: Page, name: string) {
  await page.getByRole("button", { name: /^Sort:/ }).click();
  await page.getByRole("menuitemradio", { name }).click();
}

test.describe("The Library's sort by date added", () => {
  test.beforeEach(async ({ page }) => {
    await addTwoAndOpenTheFirst(page);
    await chooseSort(page, "Date added");
  });

  test("lists the pieces added last first", async ({ page }) => {
    await expect(listedTitles(page)).toHaveText([
      "Chord Study",
      "Little Study",
    ]);
  });

  test("puts the choice in the address", async ({ page }) => {
    await expect(page).toHaveURL(/sort=added/);
  });

  test("says when each piece was added", async ({ page }) => {
    await expect(
      page.getByRole("list", { name: "Pieces" }).locator(".piece-row-when"),
    ).toHaveText(["Added today", "Added today"]);
  });
});

test.describe("The Library's sort menu", () => {
  test("does not offer the date added for built-in pieces alone", async ({
    page,
  }) => {
    await page.goto("/library?pieces=built-in&view=pieces");
    await page.getByRole("button", { name: /^Sort:/ }).click();
    await expect(
      page.getByRole("menuitemradio", { name: "Date added" }),
    ).toHaveCount(0);
  });
});

test.describe("A piece never opened", () => {
  test("says when it was added rather than when it was opened", async ({
    page,
  }) => {
    await addTwoAndOpenTheFirst(page);
    await expect(
      page.getByRole("list", { name: "Pieces" }).locator(".piece-row-when"),
    ).toHaveText(["Opened today", "Added today"]);
  });
});
