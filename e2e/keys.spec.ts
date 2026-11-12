import path from "node:path";
import { openSectionMenu } from "./piece-page";
import { expect, type Page, test } from "./without-built-ins";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "chord-study.musicxml",
);

function openingRow(page: Page) {
  return page.locator(".outline-row").filter({ hasText: "Opening" });
}

async function openChordStudy(page: Page) {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(fixture);
  await page.getByRole("link", { name: /Chord Study/ }).click();
}

test("a key chosen for a section is shown and kept after reloading", async ({
  page,
}) => {
  await openChordStudy(page);
  await openSectionMenu(page);
  await page.getByRole("button", { name: "New section" }).click();
  await page.getByLabel("Name").fill("Opening");
  await page.getByRole("combobox", { name: "Key" }).selectOption("D major");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(openingRow(page)).toContainText("D major (your choice)");
  await page.reload();
  await openSectionMenu(page);
  await expect(openingRow(page)).toContainText("D major (your choice)");
});

test("a choice of no key for the piece is shown as the user's choice", async ({
  page,
}) => {
  await openChordStudy(page);
  await page.getByRole("button", { name: "About this piece" }).click();
  await page.getByRole("button", { name: "Assign different key" }).click();
  await page
    .getByRole("combobox", { name: "Key of the piece" })
    .selectOption("No key");
  await expect(page.locator(".piece-key")).toContainText(
    "No key (your choice)",
  );
});

test("a section in another key is set apart in the section bar", async ({
  page,
}) => {
  await openChordStudy(page);
  await openSectionMenu(page);
  await page.getByRole("button", { name: "New section" }).click();
  await page.getByLabel("Name").fill("Opening");
  await page.getByRole("combobox", { name: "Key" }).selectOption("D major");
  await page.getByRole("button", { name: "Save" }).click();
  await openingRow(page).locator(".outline-select").click();
  await expect(page.locator(".section-bar-button")).toContainText("Key change");
});
