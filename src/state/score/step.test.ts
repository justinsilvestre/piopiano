import * as Fixtures from "#state/fixtures.ts";
import type { Step as StepType } from "#state/score/step.ts";
import * as Step from "#state/score/step.ts";

/** Steps for the given measure numbers, one per measure, indexed in performance order. */
function performance(measureNumbers: readonly number[]): StepType[] {
  return measureNumbers.map((number, index) =>
    withMeasureNumber(number, Fixtures.step(index, number, [])),
  );
}

function withMeasureNumber(number: number, step: StepType): StepType {
  return { ...step, measureNumber: number, measureIndex: number };
}

function range(low: number, high: number): number[] {
  return Array.from({ length: high - low + 1 }, (_, offset) => low + offset);
}

/**
 * The performance of a piece with a repeat of measures 0 to 7, first ending 8 and second ending 9,
 * followed by a repeat of measures 10 to 22, first ending 23 and second ending 24.
 */
const repeatedPiece = performance([
  ...range(0, 8),
  ...range(0, 7),
  9,
  ...range(10, 23),
  ...range(10, 22),
  24,
]);

function sectionMeasures(
  first: number,
  last: number,
  steps: readonly StepType[],
): readonly number[] {
  return Step.inSectionOnce(first, last, steps).map(
    (step) => step.measureNumber,
  );
}

describe("Score.Step", () => {
  describe("inSectionOnce", () => {
    it("plays a section inside a repeated passage once", () => {
      expect(sectionMeasures(10, 15, repeatedPiece)).toEqual(range(10, 15));
    });

    it("follows a repeat with both endings when the section holds the whole passage", () => {
      expect(sectionMeasures(0, 9, repeatedPiece)).toEqual([
        ...range(0, 8),
        ...range(0, 7),
        9,
      ]);
    });

    it("plays a section ending on a first ending once", () => {
      expect(sectionMeasures(0, 8, repeatedPiece)).toEqual(range(0, 8));
    });

    it("skips the first ending when the section runs past it", () => {
      expect(sectionMeasures(5, 12, repeatedPiece)).toEqual([
        5, 6, 7, 9, 10, 11, 12,
      ]);
    });

    it("plays a section ending on a first ending with that ending", () => {
      expect(sectionMeasures(5, 8, repeatedPiece)).toEqual([5, 6, 7, 8]);
    });

    it("plays a whole piece with a da capo through the repeat of its opening", () => {
      expect(
        sectionMeasures(0, 4, performance([...range(0, 4), ...range(0, 2)])),
      ).toEqual([...range(0, 4), ...range(0, 2)]);
    });

    it("plays a repeated passage at the end of the piece in full", () => {
      expect(
        sectionMeasures(
          90,
          105,
          performance([...range(90, 105), ...range(98, 105)]),
        ),
      ).toEqual([...range(90, 105), ...range(98, 105)]);
    });

    it("plays the first repeat in full but the second without its second ending", () => {
      expect(sectionMeasures(0, 23, repeatedPiece)).toEqual([
        ...range(0, 8),
        ...range(0, 7),
        ...range(9, 23),
      ]);
    });

    it("plays a section of a piece without repeats as written", () => {
      expect(sectionMeasures(2, 4, performance(range(0, 9)))).toEqual([
        2, 3, 4,
      ]);
    });

    it("gives no steps for a section whose measures have none", () => {
      expect(sectionMeasures(30, 35, repeatedPiece)).toEqual([]);
    });
  });
});
