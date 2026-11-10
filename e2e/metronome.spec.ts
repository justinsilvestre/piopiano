import path from "node:path";
import { expect, type Page, test } from "./without-built-ins";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);

/** Counts the metronome's clicks, which are the only square-wave sounds the app makes. */
function countClicks() {
  const counted = window as unknown as { clicks: number };
  counted.clicks = 0;
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (when) {
    if (this.type === "square") counted.clicks += 1;
    return start.call(this, when);
  };
}

const clicks = (page: Page) =>
  page.evaluate(() => (window as unknown as { clicks: number }).clicks);

async function practiceWithMetronome(page: Page) {
  await page.addInitScript(countClicks);
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(fixture);
  await page.getByRole("link", { name: /Little Study/ }).click();
  await page.getByRole("button", { name: "Metronome" }).click();
  await page.getByRole("button", { name: "Practice", exact: true }).click();
}

test("practicing with the metronome on clicks while waiting for notes", async ({
  page,
}) => {
  await practiceWithMetronome(page);
  await expect.poll(() => clicks(page)).toBeGreaterThan(2);
});

test("turning the metronome off while practicing stops the clicks", async ({
  page,
}) => {
  await practiceWithMetronome(page);
  await expect.poll(() => clicks(page)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Metronome" }).click();
  const afterOff = (await clicks(page)) + 1;
  await page.waitForTimeout(1500);
  expect(await clicks(page)).toBeLessThanOrEqual(afterOff);
});
