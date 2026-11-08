import path from "node:path";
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
  await page.getByRole("button", { name: /Section/ }).click();
  await page.getByRole("button", { name: "Divide" }).click();
  await page.getByRole("button", { name: "Measure 9", exact: true }).click();
  await page.getByRole("button", { name: "Measure 17", exact: true }).click();
  await page.getByRole("button", { name: "Create sections" }).click();
  await expect(
    page.locator(".section-name").filter({ hasText: /^Measures/ }),
  ).toHaveText(["Measures 1–8", "Measures 9–16", "Measures 17–24"]);
});
