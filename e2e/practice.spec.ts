import fs from "node:fs";
import path from "node:path";
import { addPieces } from "./add-pieces";
import { openSectionDetails, openSectionMenu, startMode } from "./piece-page";
import { expect, type Page, test } from "./without-built-ins";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);
const chordStudy = path.join(
  import.meta.dirname,
  "fixtures",
  "chord-study.musicxml",
);

/** The keys of "Little Study" in step order, for both hands. */
const bothHands = [[60, 48], [62], [64], [65], [67, 43], [64, 48], [60, 48]];

async function addLittleStudy(page: Page) {
  await addPiece(page, fixture, "Little Study");
}

async function addPiece(page: Page, file: string, title: string) {
  await addPieces(page, file);
  // The piece's link appears together with the dialog that prepares it, so the dialog is waited out only once it has appeared.
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await expect(
    page.getByRole("dialog", { name: "Preparing your pieces" }),
  ).toHaveCount(0);
}

/** The number of stored pieces, so that a test can wait for a piece to be saved before reloading. */
function storedPieceCount(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const opened = indexedDB.open("piopiano");
        opened.onsuccess = () => {
          const request = opened.result
            .transaction("pieces")
            .objectStore("pieces")
            .count();
          request.onsuccess = () => resolve(request.result);
        };
      }),
  );
}

async function play(page: Page, midi: number) {
  await page.evaluate((note) => window.piopiano.noteOn(note), midi);
  await page.evaluate((note) => window.piopiano.noteOff(note), midi);
}

test("adding a piece shows it in the library with its metadata and no medals yet", async ({
  page,
}) => {
  await addLittleStudy(page);
  await expect(page.getByText("Test Composer")).toBeVisible();
  await expect(
    page.getByRole("img", { name: /^(Learn|Perform):/ }),
  ).toHaveCount(0);
});

test("the library survives a reload", async ({ page }) => {
  await addLittleStudy(page);
  await expect.poll(() => storedPieceCount(page)).toBe(1);
  await page.reload();
  await expect(page.getByText("Little Study")).toBeVisible();
});

test("learning a piece with simulated MIDI records an attempt", async ({
  page,
}) => {
  await addLittleStudy(page);
  await page.getByRole("link", { name: /Little Study/ }).click();
  await expect(page.getByText("m. 1–3")).toBeVisible();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C3 C4")).toBeVisible();

  await play(page, 61);
  await expect(page.getByText("wrong: C♯4")).toBeVisible();

  for (const chord of bothHands)
    for (const midi of chord) await play(page, midi);

  const summary = page.getByRole("dialog", { name: "Learn summary" });
  await expect(
    summary.getByRole("img", { name: "Learn: 91%, Silver" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await openSectionDetails(page, "Whole piece");
  await expect(
    page
      .getByRole("region", { name: "Details of Whole piece" })
      .getByRole("img", { name: "Learn: 91%, Silver" }),
  ).toBeVisible();
  await expect(page.getByRole("cell", { name: "Both hands" })).toBeVisible();
});

test("a medal earned with one hand shows on that hand's part of the hands button", async ({
  page,
}) => {
  await addLittleStudy(page);
  await page.getByRole("link", { name: /Little Study/ }).click();
  await page.getByRole("button", { name: "Right", exact: true }).click();
  await startMode(page, "Learn");
  for (const chord of bothHands) await play(page, Math.max(...chord));
  await page.getByRole("button", { name: "Close" }).click();

  await expect(
    page
      .getByRole("group", { name: "Hands" })
      .getByRole("button", { name: "Right hand, Learn: 100%, Perfect" }),
  ).toBeVisible();
});

test("a chord held correctly by one hand is not shown as wrong on the other hand's hint", async ({
  page,
}) => {
  await addLittleStudy(page);
  await page.getByRole("link", { name: /Little Study/ }).click();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C3 C4")).toBeVisible();

  await page.evaluate((note) => window.piopiano.noteOn(note), 60);
  await play(page, 47);
  await page.evaluate((note) => window.piopiano.noteOn(note), 46);

  const leftHint = page.getByRole("note", { name: "Left hand: C3" });
  await expect(leftHint.locator(".key-wrong")).toHaveCount(1);
});

test("a key held down while the rest of the chord comes late still counts", async ({
  page,
}) => {
  await addLittleStudy(page);
  await page.getByRole("link", { name: /Little Study/ }).click();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C3 C4")).toBeVisible();

  await page.evaluate((note) => window.piopiano.noteOn(note), 48);
  await page.waitForTimeout(500);
  await play(page, 60);

  await expect(page.getByText("Play: D4")).toBeVisible();
});

test("striking a held chord again while the other hand goes on is not a wrong note", async ({
  page,
}) => {
  await addPiece(page, chordStudy, "Chord Study");
  await page.getByRole("link", { name: /Chord Study/ }).click();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: C3 C4 E4 G4")).toBeVisible();

  for (const midi of [60, 64, 67, 48]) await play(page, midi);
  await expect(page.getByText("Play: D3")).toBeVisible();
  await play(page, 60);
  await play(page, 61);

  await expect(page.locator(".practice-stats")).toContainText("80%");
});

test("a wrong file is rejected with a message", async ({ page }) => {
  await addPieces(page, {
    name: "notes.xml",
    mimeType: "text/xml",
    buffer: Buffer.from("<html/>"),
  });
  await expect(page.getByText("Could not add notes.xml")).toBeVisible();
});

test("exporting produces a bundle with the library", async ({ page }) => {
  await addLittleStudy(page);
  await page.getByRole("link", { name: "Settings" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export bundle" }).click();
  const file = await (await download).path();
  const bundle = JSON.parse(fs.readFileSync(file ?? "", "utf8"));
  expect(bundle.pieces).toHaveLength(1);
  expect(bundle.pieces[0].title).toBe("Little Study");
});

test("learning a section inside a repeat needs a single pass", async ({
  page,
}) => {
  const repeatStudy = path.join(
    import.meta.dirname,
    "fixtures",
    "repeat-study.musicxml",
  );
  await addPiece(page, repeatStudy, "Repeat Study");
  await page.getByRole("link", { name: /Repeat Study/ }).click();
  await openSectionMenu(page);
  await page.getByRole("button", { name: "Select measures" }).click();
  await page.getByRole("button", { name: "Measure 3", exact: true }).click();
  await page.getByRole("button", { name: "Measure 4", exact: true }).click();
  await startMode(page, "Learn");
  await expect(page.getByText("Play: E4")).toBeVisible();

  await play(page, 64);
  await play(page, 65);

  await expect(
    page.getByRole("dialog", { name: "Learn summary" }),
  ).toBeVisible();
});
