import { addPieces, fixture } from "./add-pieces";
import { expect, type Page, test } from "./without-built-ins";

/** The number of stored pieces, so that a test can wait for a deletion to be saved. */
function storedPieceCount(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const opened = indexedDB.open("piopiano");
        opened.onsuccess = () => {
          const request = opened.result
            .transaction("pieces")
            .objectStore("pieces")
            .count();
          request.onsuccess = () => resolve(request.result);
        };
      }),
  );
}

async function choose(page: Page, action: string) {
  await page.getByRole("button", { name: "Actions for Little Study" }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

test.beforeEach(async ({ page }) => {
  await addPieces(page, fixture("little-study"));
});

test.describe("The menu of one of the user's own pieces", () => {
  test("offers Edit details and Delete", async ({ page }) => {
    await page
      .getByRole("button", { name: "Actions for Little Study" })
      .click();
    await expect(page.getByRole("menuitem")).toHaveText([
      "Edit details",
      "Delete",
    ]);
  });

  test.describe("when Edit details is chosen", () => {
    test.beforeEach(async ({ page }) => {
      await choose(page, "Edit details");
      await page
        .getByRole("dialog", { name: "Edit details" })
        .getByLabel("Title", { exact: true })
        .fill("Renamed Study");
    });

    test("saves the details changed in its dialog", async ({ page }) => {
      await page.getByRole("button", { name: "Save" }).click();
      await expect(
        page.getByRole("link", { name: "Renamed Study" }),
      ).toBeVisible();
    });

    test("keeps the details when the dialog is cancelled", async ({ page }) => {
      await page.getByRole("button", { name: "Cancel" }).click();
      await expect(
        page.getByRole("link", { name: "Little Study" }),
      ).toBeVisible();
    });
  });

  test.describe("when Delete is chosen", () => {
    test.beforeEach(async ({ page }) => {
      await choose(page, "Delete");
    });

    test("asks to confirm, naming the piece", async ({ page }) => {
      await expect(page.getByRole("listitem")).toHaveText(
        /^Little Study: delete this piece\?/,
      );
    });

    test("keeps the piece when Keep it is pressed", async ({ page }) => {
      await page.getByRole("button", { name: "Keep it" }).click();
      await expect(
        page.getByRole("link", { name: "Little Study" }),
      ).toBeVisible();
    });

    test("removes the piece from the list when Delete is pressed", async ({
      page,
    }) => {
      await page.getByRole("button", { name: "Delete", exact: true }).click();
      await expect(
        page.getByRole("link", { name: "Little Study" }),
      ).toHaveCount(0);
    });

    test("removes the piece from storage when Delete is pressed", async ({
      page,
    }) => {
      await page.getByRole("button", { name: "Delete", exact: true }).click();
      await expect.poll(() => storedPieceCount(page)).toBe(0);
    });
  });
});
