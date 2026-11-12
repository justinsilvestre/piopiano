import path from "node:path";
import { expect, type Page, test } from "./without-built-ins";

const littleStudy = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);
const chordStudy = path.join(
  import.meta.dirname,
  "fixtures",
  "chord-study.musicxml",
);
const printedTitle = path.join(
  import.meta.dirname,
  "fixtures",
  "printed-title.musicxml",
);

async function addPiece(page: Page, file: string) {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add your first piece" }).click();
  await (await chooser).setFiles(file);
}

async function addAnotherPiece(page: Page, file: string) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add pieces" }).click();
  await (await chooser).setFiles(file);
}

/** The arrangers of the stored pieces, so that a test can wait for an edit to be saved before reloading. */
function storedArrangers(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const opened = indexedDB.open("piopiano");
        opened.onsuccess = () => {
          const request = opened.result
            .transaction("pieces")
            .objectStore("pieces")
            .getAll();
          request.onsuccess = () =>
            resolve(request.result.map((piece) => piece.arranger));
        };
      }),
  );
}

async function editDetails(
  page: Page,
  title: string,
  details: { arranger: string; genre: string; period: string },
) {
  await page
    .getByRole("listitem")
    .filter({ hasText: title })
    .getByRole("button", { name: "Edit details" })
    .click();
  const form = page.locator(".details-form");
  await form.getByLabel("Arranger").fill(details.arranger);
  await form.getByLabel("Genre").selectOption({ label: details.genre });
  await form.getByLabel("Period").selectOption({ label: details.period });
  await form.getByRole("button", { name: "Save" }).click();
}

test("a piece named only in the printed text takes its title and composer from it", async ({
  page,
}) => {
  await addPiece(page, printedTitle);
  await expect(
    page.getByRole("link", {
      name: /Printed Prelude, Op\. 3 No\. 1.*Printed Composer/,
    }),
  ).toBeVisible();
});

test("editing a piece's details shows its genre and period, and they persist", async ({
  page,
}) => {
  await addPiece(page, littleStudy);
  await editDetails(page, "Little Study", {
    arranger: "Test Arranger",
    genre: "Classical",
    period: "Romantic (until about 1900)",
  });
  await expect.poll(() => storedArrangers(page)).toEqual(["Test Arranger"]);
  await page.reload();
  await expect(
    page.getByRole("link", {
      name: /Little Study.*arr\. Test Arranger.*Classical · Romantic/,
    }),
  ).toBeVisible();
});

test("choosing a genre shows only the pieces of that genre", async ({
  page,
}) => {
  await addPiece(page, littleStudy);
  await addAnotherPiece(page, chordStudy);
  await expect(page.getByRole("link", { name: /Chord Study/ })).toBeVisible();
  await editDetails(page, "Little Study", {
    arranger: "",
    genre: "Classical",
    period: "Baroque (until about 1750)",
  });
  await page
    .locator(".library-filters")
    .getByLabel("Genre")
    .selectOption({ label: "Classical" });
  await expect(page.getByRole("link", { name: /Chord Study/ })).toBeHidden();
});
