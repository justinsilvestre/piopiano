import { describe, expect, it } from "vitest";
import type { Meter } from "#state/harmonicAnalysis/position.ts";
import { differenceOf } from "#state/page/harmonicAnalysis/chordDifference.ts";
import type { Sonority } from "#state/page/harmonicAnalysis/chordGroups.ts";

const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

/** Four beats to the measure, each a quarter note, from measure 1. */
const meter: Meter = {
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
};

function sonority(
  label: string,
  [start, end]: readonly [number, number],
  pitchClasses: readonly number[],
  parts: readonly Sonority[] = [],
): Sonority {
  return {
    id: `${label}@${start}`,
    label,
    start,
    end,
    pitchClasses,
    pitchNames: new Map(pitchClasses.map((each) => [each, NAMES[each] ?? ""])),
    parts,
  };
}

const G = [7, 11, 2];
const G_MAJOR_SEVENTH = [7, 11, 2, 6];
const D_MINOR_SEVENTH = [2, 5, 9, 0];

describe("differenceOf", () => {
  describe("for a single chord", () => {
    it("names the root of the same notes heard another way", () => {
      const heard = [sonority("C6", [0, 1], [0, 4, 7, 9])];
      const reading = sonority("Am7", [0, 1], [9, 0, 4, 7]);
      expect(differenceOf(reading, heard, meter)).toBe(
        "The same notes heard with A as the root",
      );
    });

    it("names the chord the same notes make over the same root", () => {
      const heard = [sonority("Dm7", [0, 1], D_MINOR_SEVENTH)];
      const reading = sonority("Dø7", [0, 1], D_MINOR_SEVENTH);
      expect(differenceOf(reading, heard, meter)).toBe(
        "The same notes heard as Dø7",
      );
    });

    it("names the note left out and where the reading ends", () => {
      const heard = [sonority("Dm7", [0.75, 1.5], D_MINOR_SEVENTH)];
      const reading = sonority("Dm", [0.75, 1], [2, 5, 9]);
      expect(differenceOf(reading, heard, meter)).toBe(
        "Without the C, until m. 2",
      );
    });

    it("names the note added and where the reading begins", () => {
      const heard = [sonority("G", [0, 1], G)];
      const reading = sonority("Em7/B", [0.25, 1], [4, ...G]);
      expect(differenceOf(reading, heard, meter)).toBe(
        "With an E added, from beat 2 of m. 1",
      );
    });

    it("names the beat where a reading begins on a barline", () => {
      const heard = [sonority("D/F♯", [1.25, 1.5], [2, 6, 9])];
      const reading = sonority("D/F♯", [1, 1.5], [2, 6, 9]);
      expect(differenceOf(reading, heard, meter)).toBe(
        "The same chord, from beat 1 of m. 2",
      );
    });

    it("names a stretch within one measure once", () => {
      const heard = [sonority("G", [0, 1], G)];
      const reading = sonority("Bm/D", [0.25, 0.5], [11, 2]);
      expect(differenceOf(reading, heard, meter)).toBe(
        "Without the G, from beat 2 until beat 3 of m. 1",
      );
    });

    it("names the chords a chord heard is held through", () => {
      const heard = [
        sonority("Gmaj7", [0, 1], G_MAJOR_SEVENTH),
        sonority("D", [1, 1.25], [2, 6]),
        sonority("G", [1.25, 2], G),
      ];
      const reading = sonority("Gmaj7", [0, 2], G_MAJOR_SEVENTH);
      expect(differenceOf(reading, heard, meter)).toBe(
        "Gmaj7 held through D and G",
      );
    });

    it("names where a chord heard is held until", () => {
      const heard = [
        sonority("Gmaj7", [0, 1], G_MAJOR_SEVENTH),
        sonority("G", [1, 2], G),
      ];
      const reading = sonority("Gmaj7", [0, 1.5], G_MAJOR_SEVENTH);
      expect(differenceOf(reading, heard, meter)).toBe(
        "Gmaj7 held until beat 3 of m. 2",
      );
    });

    it("names where the same chord ends sooner", () => {
      const heard = [sonority("G", [0, 1], G)];
      const reading = sonority("G", [0, 0.25], G);
      expect(differenceOf(reading, heard, meter)).toBe(
        "The same chord, until beat 2 of m. 1",
      );
    });

    it("names where the same chord begins again", () => {
      const heard = [sonority("G", [0, 1], G)];
      const reading = sonority("G", [0.5, 1], G);
      expect(differenceOf(reading, heard, meter)).toBe(
        "The same chord, from beat 3 of m. 1",
      );
    });
  });

  describe("for a succession", () => {
    const heardF = sonority("F", [0.5, 0.75], [5, 9, 0]);
    const heardDm7 = sonority("Dm7", [0.75, 1.5], D_MINOR_SEVENTH);

    it("says when it takes the chords heard as a pair", () => {
      const reading = sonority("F–Dm7", [0.5, 1.5], D_MINOR_SEVENTH, [
        heardF,
        heardDm7,
      ]);
      expect(differenceOf(reading, [heardF, heardDm7], meter)).toBe(
        "The F and Dm7 heard here, taken as a pair",
      );
    });

    it("names the chords heard that it hears otherwise", () => {
      const dm = sonority("Dm", [0.75, 1.5], [2, 5, 9]);
      const reading = sonority("F–Dm", [0.5, 1.5], D_MINOR_SEVENTH, [
        heardF,
        dm,
      ]);
      expect(differenceOf(reading, [heardF, heardDm7], meter)).toBe(
        "F, then Dm, in place of Dm7",
      );
    });

    it("names the chords it hears otherwise in the order they are heard", () => {
      const heard = [
        sonority("G", [1.25, 2], G),
        sonority("Gmaj7", [0, 1], G_MAJOR_SEVENTH),
        sonority("D", [1, 1.25], [2, 6]),
      ];
      const reading = sonority(
        "Em7/B–G",
        [0.75, 2],
        [4, ...G],
        [
          sonority("Em7/B", [0.75, 1.75], [4, ...G]),
          sonority("G", [1.75, 2], G),
        ],
      );
      expect(differenceOf(reading, heard, meter)).toBe(
        "Em7/B, then G, in place of Gmaj7 and D",
      );
    });

    it("says when it lies within one chord heard", () => {
      const heardG = sonority("G", [0, 1], G);
      const reading = sonority("G–Bm/D", [0, 1], G, [
        sonority("G", [0, 0.5], G),
        sonority("Bm/D", [0.5, 0.75], [11, 2]),
      ]);
      expect(differenceOf(reading, [heardG], meter)).toBe(
        "G, then Bm/D, where G alone is heard",
      );
    });
  });
});
