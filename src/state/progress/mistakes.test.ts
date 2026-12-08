import { chord, note, step } from "#state/fixtures.ts";
import * as Mistakes from "#state/progress/mistakes.ts";

/** Two measures of steps, each step a C major chord with a left-hand C below. */
const steps = Array.from({ length: 8 }, (_, index) =>
  step(index, index * 0.25, [
    ...chord("RightHand", [60, 64, 67]),
    note("LeftHand", 48),
  ]),
);

describe("Progress.Mistakes.measureMistakeCounts", () => {
  it("counts each distinct wrong key of a hand as one mistake", () => {
    expect(
      Mistakes.measureMistakeCounts("Both", steps, [
        { step: 1, wrong: [61, 62], missed: [] },
      ]),
    ).toEqual(new Map([[1, 2]]));
  });

  it("counts a wrong key struck twice as one mistake", () => {
    expect(
      Mistakes.measureMistakeCounts("Both", steps, [
        { step: 1, wrong: [61, 61], missed: [] },
      ]),
    ).toEqual(new Map([[1, 1]]));
  });

  it("counts a wrong key played instead of a note as one mistake", () => {
    expect(
      Mistakes.measureMistakeCounts("Both", steps, [
        { step: 1, wrong: [61], missed: [60] },
      ]),
    ).toEqual(new Map([[1, 1]]));
  });

  it("counts the mistakes of each hand separately", () => {
    expect(
      Mistakes.measureMistakeCounts("Both", steps, [
        { step: 1, wrong: [61, 47], missed: [] },
      ]),
    ).toEqual(new Map([[1, 2]]));
  });

  it("counts each missed note of a hand as one mistake when the hand played others", () => {
    expect(
      Mistakes.measureMistakeCounts("Both", steps, [
        { step: 1, wrong: [], missed: [60, 64] },
      ]),
    ).toEqual(new Map([[1, 2]]));
  });

  it("counts the notes of a hand all missed as one mistake", () => {
    expect(
      Mistakes.measureMistakeCounts("Both", steps, [
        { step: 1, wrong: [], missed: [60, 64, 67] },
      ]),
    ).toEqual(new Map([[1, 1]]));
  });

  it("counts a step whose notes were all missed as one mistake for each hand", () => {
    expect(
      Mistakes.measureMistakeCounts("Both", steps, [
        { step: 1, wrong: [], missed: [48, 60, 64, 67] },
      ]),
    ).toEqual(new Map([[1, 2]]));
  });

  it("counts a step missed by the hand played as one mistake", () => {
    expect(
      Mistakes.measureMistakeCounts("RightOnly", steps, [
        { step: 1, wrong: [], missed: [60, 64, 67] },
      ]),
    ).toEqual(new Map([[1, 1]]));
  });

  it("adds up the mistakes of a measure's steps", () => {
    expect(
      Mistakes.measureMistakeCounts("Both", steps, [
        { step: 0, wrong: [61], missed: [] },
        { step: 3, wrong: [62], missed: [] },
        { step: 5, wrong: [62], missed: [] },
      ]),
    ).toEqual(
      new Map([
        [1, 2],
        [2, 1],
      ]),
    );
  });

  it("adds up the mistakes of a measure played twice", () => {
    const repeated = [
      ...steps.slice(0, 4),
      ...steps
        .slice(0, 4)
        .map((given) => ({ ...given, index: given.index + 8 })),
    ];
    expect(
      Mistakes.measureMistakeCounts("Both", repeated, [
        { step: 0, wrong: [61], missed: [] },
        { step: 9, wrong: [61], missed: [] },
      ]),
    ).toEqual(new Map([[1, 2]]));
  });

  it("leaves out mistakes at steps it was not given", () => {
    expect(
      Mistakes.measureMistakeCounts("Both", steps, [
        { step: 20, wrong: [61], missed: [] },
      ]),
    ).toEqual(new Map());
  });
});

describe("Progress.Mistakes.handOfKey", () => {
  it("is the hand of the note nearest in pitch", () => {
    expect(Mistakes.handOfKey(52, steps[0]?.notes ?? [])).toBe("LeftHand");
  });

  it("is undefined when there are no notes", () => {
    expect(Mistakes.handOfKey(52, [])).toBeUndefined();
  });
});
