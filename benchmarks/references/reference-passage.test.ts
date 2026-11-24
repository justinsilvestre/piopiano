import { describe, expect, it } from "vitest";
import {
  bar,
  measuresOf,
  stepsOf,
  withEnding,
} from "#state/measureFixtures.ts";
import { passageOf } from "./reference-passage";

const plain = bar([[0, [60]]]);
const bars = [plain, withEnding(1, plain), withEnding(2, plain), plain, plain];

/** The bars as a performance plays them: through the first ending, back to the start, and on through the second. */
const played = () => {
  const steps = stepsOf(bars);
  return [0, 1, 0, 2, 3, 4]
    .flatMap((position) =>
      steps.filter((step) => step.measureIndex === position),
    )
    .map((step, index) => ({ ...step, index }));
};

const passage = (last: number | undefined, count?: number) =>
  passageOf(
    { steps: played(), measures: measuresOf(bars) },
    { last, count, hasMeasureZero: false },
  );

describe("passageOf", () => {
  it("runs to the end in written order without a last measure", () => {
    expect(passage(undefined).steps.map((step) => step.measureIndex)).toEqual([
      0, 2, 3, 4,
    ]);
  });

  it("stops after the last measure asked for, in the experts' numbering", () => {
    expect(passage(2).steps.map((step) => step.measureIndex)).toEqual([0, 2]);
  });

  it("stops after the number of measures asked for", () => {
    expect(
      passage(undefined, 3).steps.map((step) => step.measureIndex),
    ).toEqual([0, 2, 3]);
  });

  it("gives the number of its last measure", () => {
    expect(passage(undefined, 3).lastMeasure).toBe(3);
  });

  it("gives the span of each measure kept by the experts' number", () => {
    expect([...passage(2).spans.keys()]).toEqual([1, 2]);
  });
});
