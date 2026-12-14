import path from "node:path";
import { addPieces } from "./add-pieces";
import { chooseMode, openSectionDetails, startMode } from "./piece-page";
import { storedRecord } from "./stored-records";
import { expect, test } from "./without-built-ins";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);

test("performing a piece without striking a key records a Perform attempt with no notes", async ({
  page,
}) => {
  await addPieces(page, fixture);
  await page.getByRole("link", { name: /Little Study/ }).click();
  await expect(page.getByText("m. 1–3")).toBeVisible();

  await startMode(page, "Perform");
  await expect(page.getByText("Count-in…")).toBeVisible();

  // Three measures at 120 beats per minute follow a one-measure count-in.
  const summary = page.getByRole("dialog", { name: "Perform summary" });
  await expect(summary).toBeVisible({ timeout: 15000 });
  await expect(summary.getByRole("img", { name: "Perform: 0%" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await openSectionDetails(page, "Whole piece");
  await expect(
    page.getByRole("cell", { name: "Perform", exact: true }),
  ).toBeVisible();
});

test("the mode last chosen is still chosen after the page is reloaded", async ({
  page,
}) => {
  await addPieces(page, fixture);
  await page.getByRole("link", { name: /Little Study/ }).click();
  await chooseMode(page, "Learn");
  await expect
    .poll(async () => {
      const settings = await storedRecord(page, "settings", "settings");
      return (settings as { pieceMode?: string } | null)?.pieceMode;
    })
    .toBe("learn");

  await page.reload();

  await expect(
    page.getByRole("button", { name: /^Mode: / }),
  ).toHaveAccessibleName("Mode: Learn");
});
