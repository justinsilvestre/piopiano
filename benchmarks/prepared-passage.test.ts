import { describe, expect, it } from "vitest";
import {
  bar,
  measuresOf,
  stepsOf,
  withEnding,
} from "#state/measureFixtures.ts";
import { preparedPassageOf } from "./prepared-passage.ts";

const plain = bar([[0, [60]]]);
const bars = [plain, withEnding(1, plain), withEnding(2, plain), plain];

/** The bars as a performance plays them: through the first ending, back to the start, and on through the second. */
const played = () => {
  const steps = stepsOf(bars);
  return [0, 1, 0, 2, 3]
    .flatMap((position) =>
      steps.filter((step) => step.measureIndex === position),
    )
    .map((step, index) => ({ ...step, index }));
};

const prepared = () =>
  preparedPassageOf({
    name: "test",
    title: "Test",
    musicXml: "",
    score: { steps: played(), measures: measuresOf(bars) },
    experts: [
      { name: "Expert", text: "Time signature: 4/4\nm1 C: I\nm2 V\nm3 I" },
    ],
    last: undefined,
  });

describe("preparedPassageOf", () => {
  it("draws each step of the written order at its first place on the score as played", () => {
    expect(prepared().scoreSteps).toEqual([0, 3, 4]);
  });

  it("places an expert's label at the start of its measure", () => {
    expect(
      prepared().experts[0]?.labels.map((label) => [
        label.numeral,
        label.start,
      ]),
    ).toEqual([
      ["I", 0],
      ["V", 1],
      ["I", 2],
    ]);
  });

  it("names each label's key", () => {
    expect(prepared().experts[0]?.labels[0]?.key).toBe("C major");
  });
});
