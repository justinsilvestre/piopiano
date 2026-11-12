import path from "node:path";
import { addPieces } from "./add-pieces";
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
  await page.getByRole("button", { name: `Actions for ${title}` }).click();
  await page.getByRole("menuitem", { name: "Edit details" }).click();
  const form = page.getByRole("dialog", { name: "Edit details" });
  await form.getByLabel("Arranger").fill(details.arranger);
  await form.getByLabel("Genre").selectOption({ label: details.genre });
  await form.getByLabel("Period").selectOption({ label: details.period });
  await form.getByRole("button", { name: "Save" }).click();
}

test("a piece named only in the printed text takes its title and composer from it", async ({
  page,
}) => {
  await addPieces(page, printedTitle);
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: "Printed Prelude, Op. 3 No. 1" }),
  ).toContainText("Printed Composer");
});

test("editing a piece's details shows its genre and period, and they persist", async ({
  page,
}) => {
  await addPieces(page, littleStudy);
  await editDetails(page, "Little Study", {
    arranger: "Test Arranger",
    genre: "Classical",
    period: "Romantic (until about 1900)",
  });
  await expect.poll(() => storedArrangers(page)).toEqual(["Test Arranger"]);
  await page.reload();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Little Study" }),
  ).toContainText(/arr\. Test Arranger.*Classical · Romantic/);
});

test("choosing a genre shows only the pieces of that genre", async ({
  page,
}) => {
  await addPieces(page, [littleStudy, chordStudy]);
  await expect(page.getByRole("link", { name: /Chord Study/ })).toBeVisible();
  await editDetails(page, "Little Study", {
    arranger: "",
    genre: "Classical",
    period: "Baroque (until about 1750)",
  });
  await page
    .getByRole("group", { name: "Genre" })
    .getByRole("button", { name: "Classical, 1 piece" })
    .click();
  await expect(page.getByRole("link", { name: /Chord Study/ })).toBeHidden();
});
