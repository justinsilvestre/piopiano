import path from "node:path";
import { openSectionDetails, startMode } from "./piece-page";
import { expect, test } from "./without-built-ins";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);

test("performing a piece without striking a key records a Perform attempt with no notes", async ({
  page,
}) => {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(fixture);
  await page.getByRole("link", { name: /Little Study/ }).click();
  await expect(page.getByText("m. 1–3")).toBeVisible();

  await startMode(page, "Perform");
  await expect(page.getByText("Count-in…")).toBeVisible();

  // Three measures at 120 beats per minute follow a one-measure count-in.
  const summary = page.getByRole("dialog", { name: "Perform summary" });
  await expect(summary).toBeVisible({ timeout: 15000 });
  await expect(summary.getByRole("img", { name: "Perform: 0%" })).toBeVisible();
  await page.getByRole("button", { name: "Back to score" }).click();

  await openSectionDetails(page, "Whole piece");
  await expect(
    page.getByRole("cell", { name: "Perform", exact: true }),
  ).toBeVisible();
});
