import path from "node:path";
import type { Locator } from "@playwright/test";
import { addPieces } from "./add-pieces";
import { startMode } from "./piece-page";
import { expect, type Page, test } from "./without-built-ins";

const littleStudy = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);

/** The color of wrong notes, `--color-wrong`, as red, green, and blue. */
const WRONG_COLOR = [0xd1, 0x3c, 0x3c];

/** How far each channel of a pixel may be from the color of wrong notes for the pixel to count as drawn in it, allowing for smoothed edges. */
const CHANNEL_TOLERANCE = 30;

test.use({ deviceScaleFactor: 2 });

async function play(page: Page, midi: number) {
  await page.evaluate((note) => window.piopiano.noteOn(note), midi);
  await page.evaluate((note) => window.piopiano.noteOff(note), midi);
}

/** Opens "Little Study" with note colors turned on or off. */
async function openLittleStudy(page: Page, noteColors: boolean) {
  await addPieces(page, littleStudy);
  await page.getByRole("link", { name: /Little Study/ }).click();
  await expect(page.locator("score-sheet .vf-notehead").first()).toBeVisible();
  if (!noteColors) return;
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("switch", { name: /Note colors/ }).click();
  await page.keyboard.press("Escape");
}

/**
 * The share of the pixels in an element's box, widened by a quarter on each side, that are drawn in the color of wrong notes.
 * The box is widened so that a mark drawn around a note head counts as well as one drawn on it.
 */
async function wrongColorShare(page: Page, element: Locator): Promise<number> {
  const box = await element.boundingBox();
  if (!box) return 0;
  const clip = {
    x: box.x - box.width / 4,
    y: box.y - box.height / 4,
    width: box.width * 1.5,
    height: box.height * 1.5,
  };
  const png = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(
    async ({ png, color, tolerance }) => {
      const bytes = Uint8Array.from(atob(png), (char) => char.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes]));
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext("2d");
      if (!context) return 0;
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, image.width, image.height);
      let matching = 0;
      for (let index = 0; index < data.length; index += 4)
        if (
          color.every(
            (channel, offset) =>
              Math.abs((data[index + offset] ?? 0) - channel) <= tolerance,
          )
        )
          matching += 1;
      return matching / (data.length / 4);
    },
    { png, color: WRONG_COLOR, tolerance: CHANNEL_TOLERANCE },
  );
}

for (const noteColors of [false, true]) {
  const colors = noteColors ? "on" : "off";

  test(`with note colors ${colors}, a wrong key drawn over its own note after a Learn run shows in the color of wrong notes`, async ({
    page,
  }) => {
    await openLittleStudy(page, noteColors);
    await startMode(page, "Learn");
    await expect(page.getByText("Play: C3 C4")).toBeVisible();
    for (const midi of [61, 60, 48, 62, 64, 65, 67, 43, 64, 48, 60, 48])
      await play(page, midi);
    await page
      .getByRole("dialog", { name: "Learn summary" })
      .getByRole("button", { name: "Close" })
      .click();

    const ghost = page.locator(".score-sheet-ghost.is-wrong");
    await expect(ghost).toHaveCount(1);
    expect(await wrongColorShare(page, ghost)).toBeGreaterThan(0.1);
  });
}

/**
 * Where the note heads marked wrong lie against the cursor: how many lie past its right edge, and how many do not.
 * A wrong mark is told apart by its fill, not by its pixels, so that the cursor's tint cannot hide it.
 */
function wrongHeadsAgainstCursor(page: Page): Promise<string> {
  return page.evaluate(() => {
    const cursor = document
      .querySelector("score-sheet [id^=cursorImg]")
      ?.getBoundingClientRect();
    const heads = [
      ...document.querySelectorAll<SVGElement>("score-sheet .note-marked"),
    ].filter((head) =>
      head.style.getPropertyValue("--note-fill").includes("--color-wrong"),
    );
    const after = heads.filter(
      (head) =>
        cursor !== undefined &&
        head.getBoundingClientRect().left > cursor.right,
    ).length;
    return `${after} after, ${heads.length - after} at or before`;
  });
}

test("a wrong key while the practiced hand rests marks only that hand's note at the step it waits for, not the notes at the cursor", async ({
  page,
}) => {
  await openLittleStudy(page, false);
  await page.getByRole("button", { name: "Left", exact: true }).click();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C3")).toBeVisible();
  // The left hand holds a whole note while the app plays the right hand, so the cursor stays behind with the right hand.
  await play(page, 48);
  await play(page, 50);
  await expect(page.getByText("wrong: D3")).toBeVisible();

  // The step waited for has one note in each hand: the left hand's G2 and the right hand's G4.
  expect(await wrongHeadsAgainstCursor(page)).toBe("1 after, 0 at or before");
});
