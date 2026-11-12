import path from "node:path";
import type { FileChooser, Page } from "@playwright/test";

/** The path of a MusicXML file in the e2e fixtures folder, named without its extension. */
export function fixture(name: string): string {
  return path.join(import.meta.dirname, "fixtures", `${name}.musicxml`);
}

/** Adds the given MusicXML files from the Library's "Add pieces" button. */
export async function addPieces(
  page: Page,
  files: Parameters<FileChooser["setFiles"]>[0],
) {
  await page.goto("/library");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add pieces" }).click();
  await (await chooser).setFiles(files);
}
