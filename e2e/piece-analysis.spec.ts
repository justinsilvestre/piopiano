import { expect, test } from "./with-few-built-ins";

test("a piece's harmonic analysis opens from its page and steps from note to note", async ({
  page,
}) => {
  await page.goto("/piece/bach-minuet-in-g-bwv-anh-114");
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("link", { name: /Harmonic analysis/ }).click();
  await expect(page).toHaveURL(
    /\/piece\/bach-minuet-in-g-bwv-anh-114\/analysis$/,
  );
  // The whole piece is analyzed before the first note shows, which is slow on a busy machine.
  await expect(page.getByText("Note 1 of 137")).toBeVisible({
    timeout: 20000,
  });
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("Note 4 of 137")).toBeVisible();
});

test("the analysis leads back to the piece", async ({ page }) => {
  await page.goto("/piece/bach-minuet-in-g-bwv-anh-114/analysis");
  await page
    .getByRole("link", { name: "← Minuet in G major, BWV Anh. 114" })
    .click();
  await expect(page).toHaveURL(/\/piece\/bach-minuet-in-g-bwv-anh-114$/);
});
