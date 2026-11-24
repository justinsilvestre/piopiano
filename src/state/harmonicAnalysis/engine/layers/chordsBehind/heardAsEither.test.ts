import { describe, expect, it } from "vitest";
import { isHeardAsEither } from "#state/harmonicAnalysis/engine/layers/chordsBehind/heardAsEither.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

/** The notes of one chord struck together. */
const notes = (...names: readonly string[]): readonly ObservedNote[] =>
  observe(
    stepsOf([{ at: 0, notes: names.map((name) => ({ name, length: 1 })) }]),
  ).notes;

describe("isHeardAsEither", () => {
  it("holds for Bm against G over B and D alone", () => {
    expect(
      isHeardAsEither(notes("B3", "D5"), chord("B", "Minor"), chord("G")),
    ).toBe(true);
  });

  it("holds for G against B°⁷ over B, D, F and A♭ with G", () => {
    expect(
      isHeardAsEither(
        notes("B3", "D4", "G5", "F5", "Ab5"),
        chord("G"),
        chord("B", "DiminishedSeventh"),
      ),
    ).toBe(true);
  });

  it("holds for E° against C⁷ over its upper notes", () => {
    expect(
      isHeardAsEither(
        notes("E3", "G4", "Bb4"),
        chord("E", "Diminished"),
        chord("C", "DominantSeventh"),
      ),
    ).toBe(true);
  });

  it("fails for a chord sharing one note", () => {
    expect(
      isHeardAsEither(notes("C4", "E4", "G4"), chord("G"), chord("C")),
    ).toBe(false);
  });

  it("fails for a chord on the leader's root", () => {
    expect(
      isHeardAsEither(notes("C4", "G4"), chord("C", "Minor"), chord("C")),
    ).toBe(false);
  });

  it("fails for a triad whose third is not heard", () => {
    expect(
      isHeardAsEither(
        notes("E4", "B4"),
        chord("E", "Minor"),
        chord("C", "MajorSeventh"),
      ),
    ).toBe(false);
  });

  it("fails for a diminished triad whose fifth is not heard", () => {
    expect(
      isHeardAsEither(
        notes("C4", "E4", "G4"),
        chord("E", "Diminished"),
        chord("C"),
      ),
    ).toBe(false);
  });

  it("fails for a seventh chord whose seventh is not heard", () => {
    expect(
      isHeardAsEither(
        notes("C4", "E4", "G4"),
        chord("E", "MinorSeventh"),
        chord("C"),
      ),
    ).toBe(false);
  });
});
