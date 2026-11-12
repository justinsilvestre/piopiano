import path from "node:path";
import { openSectionDetails } from "./piece-page";
import { expect, test } from "./without-built-ins";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "chord-study.musicxml",
);

test("dividing the whole piece creates a section for each part", async ({
  page,
}) => {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(fixture);
  await page.getByRole("link", { name: /Chord Study/ }).click();
  await openSectionDetails(page, "Whole piece");
  await page.getByRole("button", { name: "Divide" }).click();
  await page.getByRole("button", { name: "Measure 9", exact: true }).click();
  await page.getByRole("button", { name: "Measure 17", exact: true }).click();
  await page.getByRole("button", { name: "Create sections" }).click();
  await expect(
    page.locator(".section-name").filter({ hasText: /^Measures/ }),
  ).toHaveText(["Measures 1–8", "Measures 9–16", "Measures 17–24"]);
});

test("tapping a measure outside the selected section offers to switch to a section that includes it", async ({
  page,
}) => {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(fixture);
  await page.getByRole("link", { name: /Chord Study/ }).click();
  await openSectionDetails(page, "Whole piece");
  await page.getByRole("button", { name: "Divide" }).click();
  await page.getByRole("button", { name: "Measure 9", exact: true }).click();
  await page.getByRole("button", { name: "Create sections" }).click();
  await page.getByRole("button", { name: /^Measures 1–8/ }).click();
  await page.getByRole("button", { name: "Measure 12", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Switch section" })
    .getByRole("button", { name: /^Measures 9–24/ })
    .click();
  await expect(page.locator(".section-bar-name")).toHaveText("Measures 9–24");
});
