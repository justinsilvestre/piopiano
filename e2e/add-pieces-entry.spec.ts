import { addPieces, fixture } from "./add-pieces";
import { expect, type Page, test } from "./with-few-built-ins";

/** Adds a piece and opens Home once the piece is listed in the Library. */
async function openHomeWithAPiece(page: Page) {
  await addPieces(page, fixture("little-study"));
  await expect(page.getByRole("link", { name: "Little Study" })).toBeVisible();
  await page.goto("/");
}

function addButton(page: Page) {
  return page.getByRole("button", { name: "Add pieces" });
}

test.describe("The Add pieces button", () => {
  test("is on Home beside the heading of the user's pieces", async ({
    page,
  }) => {
    await openHomeWithAPiece(page);
    await expect(
      page.locator(".home-pieces-heading").getByRole("button", {
        name: "Add pieces",
      }),
    ).toBeVisible();
  });

  test("is in the Library when a search matches none of the user's pieces", async ({
    page,
  }) => {
    await addPieces(page, fixture("little-study"));
    await expect(
      page.getByRole("link", { name: "Little Study" }),
    ).toBeVisible();
    await page.goto("/library?q=minuet");
    await expect(addButton(page)).toBeVisible();
  });

  test("is in the Library's pieces view with the Built in chip", async ({
    page,
  }) => {
    await page.goto("/library?view=pieces&pieces=built-in");
    await expect(addButton(page)).toBeVisible();
  });

  test("is offered when nothing matches a search", async ({ page }) => {
    await page.goto("/library?q=nothing-like-this");
    await expect(
      page.getByText("Have a score of this piece?").getByRole("button", {
        name: "Add pieces",
      }),
    ).toBeVisible();
  });

  test("opens the file picker from the Library's toolbar", async ({ page }) => {
    await page.goto("/library?q=minuet");
    const chooser = page.waitForEvent("filechooser");
    await addButton(page).click();
    await (await chooser).setFiles(fixture("little-study"));
    await expect(
      page.getByRole("link", { name: "Little Study" }),
    ).toBeVisible();
  });
});

test.describe("The Add pieces button on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("is in the Library", async ({ page }) => {
    await page.goto("/library?view=pieces");
    await expect(addButton(page)).toBeVisible();
  });

  test("is on Home beside the heading of the user's pieces", async ({
    page,
  }) => {
    await openHomeWithAPiece(page);
    await expect(
      page.locator(".home-pieces-heading").getByRole("button", {
        name: "Add pieces",
      }),
    ).toBeVisible();
  });
});
