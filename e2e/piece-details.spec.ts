import path from "node:path";
import { expect, type Page, test } from "@playwright/test";

const printedTitle = path.join(
  import.meta.dirname,
  "fixtures",
  "printed-title.musicxml",
);

async function addPiece(page: Page, file: string) {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(file);
}

test("a piece named only in the printed text takes its title and composer from it", async ({
  page,
}) => {
  await addPiece(page, printedTitle);
  await expect(
    page.getByRole("link", {
      name: /Printed Prelude, Op\. 3 No\. 1.*Printed Composer/,
    }),
  ).toBeVisible();
});
