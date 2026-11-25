import { describe, expect, it } from "vitest";
import { isAugmentedSixthHeardAt } from "#state/harmonicAnalysis/engine/layers/chordsBehind/augmentedSixthHeard.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** The notes given struck together, the first in the left hand, heard up to the end of that event. */
const heardOver = ([bass, ...upper]: readonly string[]) =>
  heardUpTo(
    observe(
      stepsOf([
        {
          at: 0,
          notes: [
            left(bass as string, 1),
            ...upper.map((name) => right(name, 1)),
          ],
        },
      ]),
    ),
    0,
  );

const italianOnBFlat = chord("Bb", "ItalianSixth");

describe("isAugmentedSixthHeardAt", () => {
  it("hears an augmented sixth chord over its lowered sixth degree with the augmented sixth above it", () => {
    expect(
      isAugmentedSixthHeardAt(
        heardOver(["Bb2", "D4", "G#4"]),
        italianOnBFlat,
        0,
      ),
    ).toBe(true);
  });

  it("hears an augmented sixth chord over its raised fourth degree with the lowered sixth above it", () => {
    expect(
      isAugmentedSixthHeardAt(
        heardOver(["G#2", "D4", "Bb4"]),
        italianOnBFlat,
        0,
      ),
    ).toBe(true);
  });

  it("does not hear an augmented sixth chord before its lowered sixth degree sounds", () => {
    expect(
      isAugmentedSixthHeardAt(
        heardOver(["D3", "D4", "G#4"]),
        italianOnBFlat,
        0,
      ),
    ).toBe(false);
  });

  it("does not hear an augmented sixth chord before its raised fourth degree sounds", () => {
    expect(
      isAugmentedSixthHeardAt(
        heardOver(["Bb2", "D4", "F4"]),
        italianOnBFlat,
        0,
      ),
    ).toBe(false);
  });

  it("does not hear an augmented sixth chord over a bass outside it", () => {
    expect(
      isAugmentedSixthHeardAt(
        heardOver(["A2", "Bb3", "D4", "G#4"]),
        italianOnBFlat,
        0,
      ),
    ).toBe(false);
  });

  it("hears any other chord wherever it is asked", () => {
    expect(isAugmentedSixthHeardAt(heardOver(["D3"]), chord("G"), 0)).toBe(
      true,
    );
  });
});
