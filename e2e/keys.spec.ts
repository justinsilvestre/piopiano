import path from "node:path";
import { expect, type Page, test } from "./without-built-ins";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "chord-study.musicxml",
);

function openingRow(page: Page) {
  return page.locator(".section-row").filter({ hasText: "Opening" });
}

test("a key chosen for a section is shown and kept after reloading", async ({
  page,
}) => {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(fixture);
  await page.getByRole("link", { name: /Chord Study/ }).click();
  await page.getByRole("button", { name: /Section/ }).click();
  await page.getByRole("button", { name: "New section" }).click();
  await page.getByLabel("Name").fill("Opening");
  await page.getByRole("combobox", { name: "Key" }).selectOption("D major");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(openingRow(page)).toContainText("D major (your choice)");
  await page.reload();
  await page.getByRole("button", { name: /Section/ }).click();
  await expect(openingRow(page)).toContainText("D major (your choice)");
});
