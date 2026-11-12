import { expect, type Page, test } from "./with-few-built-ins";

test.use({ viewport: { width: 375, height: 812 } });

function periodSheet(page: Page) {
  return page.getByRole("dialog", { name: "Period" });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/library?view=pieces");
});

test.describe("The Library on a phone", () => {
  test("shows a button for each facet in place of its chips", async ({
    page,
  }) => {
    await expect(
      page.getByRole("button", { name: "Period", exact: true }),
    ).toBeVisible();
  });

  test.describe("when a facet's button is pressed", () => {
    test.beforeEach(async ({ page }) => {
      await page.getByRole("button", { name: "Period", exact: true }).click();
    });

    test("opens a sheet with that facet's chips", async ({ page }) => {
      await expect(
        periodSheet(page).getByRole("button", { name: /^Romantic,/ }),
      ).toBeVisible();
    });

    test("narrows the list as soon as a chip is pressed", async ({ page }) => {
      await periodSheet(page)
        .getByRole("button", { name: /^Romantic,/ })
        .click();
      await expect(page).toHaveURL(/period=romantic/);
    });

    test("closes the sheet with the button naming how many pieces match", async ({
      page,
    }) => {
      await periodSheet(page)
        .getByRole("button", { name: /^Romantic,/ })
        .click();
      await page.getByRole("button", { name: "Show 2 pieces" }).click();
      await expect(periodSheet(page)).toHaveCount(0);
    });
  });

  test.describe("once a facet has a choice", () => {
    test.beforeEach(async ({ page }) => {
      await page.getByRole("button", { name: "Period", exact: true }).click();
      await periodSheet(page)
        .getByRole("button", { name: /^Romantic,/ })
        .click();
      await page.getByRole("button", { name: "Show 2 pieces" }).click();
    });

    test("names the choice on the facet's button", async ({ page }) => {
      await expect(
        page.getByRole("button", { name: "Romantic", exact: true }),
      ).toBeVisible();
    });

    test("clears the choice with the button beside it", async ({ page }) => {
      await page.getByRole("button", { name: "Clear period" }).click();
      await expect(
        page.getByRole("button", { name: "Period", exact: true }),
      ).toBeVisible();
    });
  });
});
