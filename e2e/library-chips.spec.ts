import { expect, type Page, test } from "./with-few-built-ins";

function chip(page: Page, facet: string, name: RegExp | string) {
  return page.getByRole("group", { name: facet }).getByRole("button", { name });
}

function listedTitles(page: Page) {
  return page.getByRole("list", { name: "Pieces" }).getByRole("link");
}

test.beforeEach(async ({ page }) => {
  await page.goto("/library?view=pieces&sort=title");
});

test.describe("The Library's chips", () => {
  test.describe("when a Period chip is selected", () => {
    test.beforeEach(async ({ page }) => {
      await chip(page, "Period", /^Romantic,/).click();
    });

    test("narrow the list to the pieces of that period", async ({ page }) => {
      await expect(listedTitles(page)).toHaveText([
        "Prelude in A major, Op. 28 No. 7",
        "Prelude in C minor, Op. 28 No. 20",
      ]);
    });

    test("change the counts on the other facets' chips", async ({ page }) => {
      await expect(chip(page, "Genre", "Classical, 2 pieces")).toBeVisible();
    });

    test("dim a chip that would leave nothing", async ({ page }) => {
      await expect(chip(page, "Grade", /^3,/)).toBeDisabled();
    });

    test("put the choice in the address", async ({ page }) => {
      await expect(page).toHaveURL(/period=romantic/);
    });
  });

  test.describe("when another chip of the same facet is selected", () => {
    test("replace the first", async ({ page }) => {
      await chip(page, "Period", /^Romantic,/).click();
      await chip(page, "Period", /^Baroque,/).click();
      await expect(chip(page, "Period", /^Romantic,/)).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    });
  });

  test.describe("when a selected chip is pressed again", () => {
    test("clear it", async ({ page }) => {
      await chip(page, "Period", /^Romantic,/).click();
      await chip(page, "Period", /^Romantic,/).click();
      await expect(listedTitles(page)).toHaveCount(7);
    });
  });

  test.describe("when Clear all is pressed", () => {
    test("list every piece again", async ({ page }) => {
      await chip(page, "Period", /^Romantic,/).click();
      await chip(page, "Grade", /^7,/).click();
      await page.getByRole("button", { name: "Clear all" }).click();
      await expect(listedTitles(page)).toHaveCount(7);
    });
  });

  test.describe("after the browser goes back", () => {
    test("show the earlier selection", async ({ page }) => {
      await chip(page, "Period", /^Romantic,/).click();
      await page.goBack();
      await expect(listedTitles(page)).toHaveCount(7);
    });

    test("show the later selection again after it goes forward", async ({
      page,
    }) => {
      await chip(page, "Period", /^Romantic,/).click();
      await page.goBack();
      await page.goForward();
      await expect(listedTitles(page)).toHaveCount(2);
    });
  });

  test.describe("when the address names a choice", () => {
    test("show that chip selected", async ({ page }) => {
      await page.goto("/library?view=pieces&period=baroque");
      await expect(chip(page, "Period", /^Baroque,/)).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
  });

  test.describe("when a Grade chip is selected", () => {
    test("offer to leave out pieces with harder passages", async ({ page }) => {
      await chip(page, "Grade", /^3,/).click();
      await expect(
        page.getByRole("checkbox", {
          name: "Leave out pieces with harder passages",
        }),
      ).toBeVisible();
    });
  });
});
