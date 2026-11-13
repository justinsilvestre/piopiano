import { storedRecord } from "./stored-records";
import { expect, test } from "./without-built-ins";

test("a starting level and a daily set size chosen on the sight-reading home are kept after a reload", async ({
  page,
}) => {
  await page.goto("/sight-reading");
  await page.getByRole("button", { name: /^Level 1\b/ }).click();
  await expect(
    page.getByRole("heading", { name: "Level 1 of 8" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Dotted half notes/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Options" }).click();
  await page
    .getByRole("group", { name: "Daily set size" })
    .getByRole("button", { name: "3" })
    .click();
  await expect(page.getByText("0 of 3 today")).toBeVisible();
  await expect
    .poll(() => storedRecord(page, "settings", "sightReading"))
    .toMatchObject({ level: 1, dailyGoal: 3 });
  await page.reload();
  await expect(page.getByText("0 of 3 today")).toBeVisible();
});

test("the Initial level can be chosen as the starting level", async ({
  page,
}) => {
  await page.goto("/sight-reading");
  await page.getByRole("button", { name: /^Initial\b/ }).click();
  await expect(
    page.getByRole("heading", { name: "Initial level" }),
  ).toBeVisible();
});

test("the Initial level shows quarter notes among its patterns", async ({
  page,
}) => {
  await page.goto("/sight-reading");
  await page.getByRole("button", { name: /^Initial\b/ }).click();
  await expect(
    page.getByRole("button", { name: /^Quarter notes/ }),
  ).toBeVisible();
});
