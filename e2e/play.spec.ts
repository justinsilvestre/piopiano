import path from "node:path";
import { expect, test } from "./without-built-ins";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);

test("playing a piece without striking a key records a Play attempt with no notes", async ({
  page,
}) => {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(fixture);
  await page.getByRole("link", { name: /Little Study/ }).click();
  await expect(page.getByText("Measures 1–3")).toBeVisible();

  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByText("Count-in…")).toBeVisible();

  // Three measures at 120 beats per minute follow a one-measure count-in.
  const summary = page.getByRole("dialog", { name: "Play summary" });
  await expect(summary).toBeVisible({ timeout: 15000 });
  await expect(summary.locator(".summary-notes")).toHaveText("0%");
  await page.getByRole("button", { name: "Done" }).click();

  await page.getByRole("button", { name: /Section/ }).click();
  await page.getByRole("button", { name: "History" }).first().click();
  await expect(
    page.getByRole("cell", { name: "Play", exact: true }),
  ).toBeVisible();
});
