import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { keptOrExtracted } from "./extraction-cache.ts";
import { writeStamped } from "./stamped-files.ts";

const present = JSON.stringify({ steps: [], measures: [] });
const older = JSON.stringify({ steps: [{ notes: [{ duration: 0.25 }] }] });

/** A fresh temporary folder holding the text under `piece`, stamped "stamp". */
function folderKeeping(text: string): string {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "extractions-"));
  writeStamped(folder, "piece", "stamp", text);
  return folder;
}

const extractedAgain = async () =>
  JSON.stringify({ steps: [], measures: [], again: true });

describe("keptOrExtracted", () => {
  it("gives the kept extraction when it is in the present shape", async () => {
    const folder = folderKeeping(present);
    expect(
      await keptOrExtracted(folder, "piece", "stamp", extractedAgain),
    ).toBe(present);
  });

  describe("when the kept extraction is in an older shape", () => {
    it("extracts the score again", async () => {
      const folder = folderKeeping(older);
      expect(
        await keptOrExtracted(folder, "piece", "stamp", extractedAgain),
      ).toBe(await extractedAgain());
    });

    it("keeps the new extraction in its place", async () => {
      const folder = folderKeeping(older);
      await keptOrExtracted(folder, "piece", "stamp", extractedAgain);
      expect(fs.readFileSync(path.join(folder, "piece.json"), "utf8")).toBe(
        await extractedAgain(),
      );
    });
  });

  it("extracts a score whose kept extraction has another stamp", async () => {
    const folder = folderKeeping(present);
    expect(
      await keptOrExtracted(folder, "piece", "other stamp", extractedAgain),
    ).toBe(await extractedAgain());
  });
});
