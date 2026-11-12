import { addPieces, fixture } from "./add-pieces";
import { expect, test } from "./without-built-ins";

test.describe("After pieces are added", () => {
  test("the Library lists pieces rather than collections", async ({ page }) => {
    await addPieces(page, fixture("little-study"));
    await expect(
      page
        .getByRole("group", { name: "Show as" })
        .getByRole("button", { name: "Pieces" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("the Library has the Added by you chip selected", async ({ page }) => {
    await addPieces(page, fixture("little-study"));
    await expect(
      page
        .getByRole("group", { name: "Pieces" })
        .getByRole("button", { name: /^Added by you,/ }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("the Library lists the pieces added last first", async ({ page }) => {
    await addPieces(page, fixture("little-study"));
    await expect(
      page.getByRole("link", { name: "Little Study" }),
    ).toBeVisible();
    await addPieces(page, fixture("chord-study"));
    await expect(
      page.getByRole("list", { name: "Pieces" }).getByRole("link"),
    ).toHaveText(["Chord Study", "Little Study"]);
  });

  test("from the welcome on Home, the Library lists them", async ({ page }) => {
    await page.goto("/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose MusicXML files" }).click();
    await (await chooser).setFiles(fixture("little-study"));
    await expect(page).toHaveURL(/\/library\?.*pieces=yours/);
  });
});
