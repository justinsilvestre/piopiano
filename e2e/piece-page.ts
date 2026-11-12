import type { Page } from "@playwright/test";

type Mode = "Listen" | "Learn" | "Perform";

/** Chooses a mode in the piece page's mode menu. */
export async function chooseMode(page: Page, mode: Mode) {
  await page.getByRole("button", { name: /^Mode: / }).click();
  await page
    .getByRole("menuitemradio", { name: new RegExp(`^${mode}\\b`) })
    .click();
}

/** Chooses a mode and starts it from the cursor. */
export async function startMode(page: Page, mode: Mode) {
  await chooseMode(page, mode);
  await page.getByRole("button", { name: "Start", exact: true }).click();
}

/** Opens the section menu from the section bar. */
export async function openSectionMenu(page: Page) {
  await page.getByRole("button", { name: /^Section: / }).click();
}

/** Opens the details of a section in the section menu, opening the menu first. */
export async function openSectionDetails(page: Page, name: string) {
  await openSectionMenu(page);
  await page.getByRole("button", { name: `Details of ${name}` }).click();
}
