import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { passageFrom } from "./passage-from-spec.ts";

const note = {
  midi: 60,
  hand: "right",
  durationWholeNotes: 0.25,
  tiedFromPrevious: false,
  spelling: { letter: "C", alter: 0 },
  voice: 1,
  value: "quarter",
  dots: 0,
  tuplet: null,
  articulations: [],
  ornament: null,
  octaveShift: 0,
  isSpread: false,
  tremolo: null,
};

const step = (index: number, notes: readonly unknown[]) => ({
  index,
  measureIndex: index,
  measureNumber: index + 1,
  timestamp: index,
  measureStart: index,
  beatLength: 0.25,
  bpm: 120,
  keySignature: { fifths: 0, mode: "major" },
  timeSignature: { beats: 4, beatType: 4 },
  clefs: { upper: "treble", lower: "bass" },
  notes,
  rests: [],
  marksTempoChange: false,
  marksDynamic: false,
});

/** Writes the content to a new file in a fresh temporary folder and gives the file's path. */
function written(content: unknown): string {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "passage-"));
  const file = path.join(folder, "steps.json");
  fs.writeFileSync(file, JSON.stringify(content));
  return file;
}

describe("passageFrom", () => {
  it("reads the steps of an extraction", () => {
    const file = written({ steps: [step(0, [note]), step(1, [note])] });
    expect(passageFrom(file).steps).toHaveLength(2);
  });

  it("keeps the measures asked for", () => {
    const file = written([step(0, [note]), step(1, [note])]);
    expect(passageFrom(`${file}:1`).steps).toHaveLength(1);
  });

  describe("given a file in an older shape", () => {
    const { durationWholeNotes: _, ...oldNote } = { ...note, duration: 0.25 };

    it("fails, naming the file", () => {
      const file = written({ steps: [step(0, [oldNote])] });
      expect(() => passageFrom(file)).toThrow(file);
    });
  });
});
