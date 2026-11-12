import { expect, type Page, test } from "./with-few-built-ins";

const bachNotebook = "Bach: Notebook for Anna Magdalena Bach";

function switchOption(page: Page, name: string) {
  return page.getByRole("group", { name: "Show as" }).getByRole("button", {
    name,
  });
}

function chip(page: Page, facet: string, name: RegExp | string) {
  return page.getByRole("group", { name: facet }).getByRole("button", { name });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/library");
});

test.describe("The Library", () => {
  test("shows collections at first", async ({ page }) => {
    await expect(switchOption(page, "Collections")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test.describe("when the switch is set to Pieces", () => {
    test.beforeEach(async ({ page }) => {
      await switchOption(page, "Pieces").click();
    });

    test("lists pieces instead of collections", async ({ page }) => {
      await expect(
        page.getByRole("list", { name: "Pieces" }).getByRole("listitem"),
      ).toHaveCount(7);
    });

    test("puts the choice in the address", async ({ page }) => {
      await expect(page).toHaveURL(/view=pieces/);
    });
  });

  test.describe("when a chip is selected in the collections", () => {
    test.beforeEach(async ({ page }) => {
      await chip(page, "Grade", /^3,/).click();
    });

    test("shows only the collections that have matching pieces", async ({
      page,
    }) => {
      await expect(
        page.getByRole("region", { name: "Chopin: Preludes" }),
      ).toHaveCount(0);
    });

    test("heads each collection with how many of its pieces match", async ({
      page,
    }) => {
      await expect(
        page.getByRole("region", { name: bachNotebook }),
      ).toContainText(/4 of \d+ match/);
    });
  });

  test.describe("when the rest of a collection's matches are opened", () => {
    test.beforeEach(async ({ page }) => {
      await chip(page, "Grade", /^3,/).click();
      await page.getByRole("link", { name: "Show the other match" }).click();
    });

    test("opens the collection's page", async ({ page }) => {
      await expect(
        page.getByRole("heading", { level: 1, name: bachNotebook }),
      ).toBeVisible();
    });

    test("keeps the same chip selected", async ({ page }) => {
      await expect(chip(page, "Grade", /^3,/)).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });

    test("lists only the matching pieces", async ({ page }) => {
      await expect(
        page
          .getByRole("list", { name: `Pieces in ${bachNotebook}` })
          .getByRole("listitem"),
      ).toHaveCount(4);
    });

    test("has no Pieces facet", async ({ page }) => {
      await expect(page.getByRole("group", { name: "Pieces" })).toHaveCount(0);
    });
  });
});
