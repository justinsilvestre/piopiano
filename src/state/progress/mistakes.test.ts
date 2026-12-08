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

  it("counts a wrong key an octave from a note one hand strikes as that hand's", () => {
    const held = [
      step(0, 0, [note("RightHand", 81), ...chord("LeftHand", [41, 48, 57])]),
      step(1, 0.25, [note("RightHand", 79)]),
    ];
    expect(
      Mistakes.measureMistakeCounts("Both", held, [
        { step: 1, wrong: [67], missed: [79] },
      ]),
    ).toEqual(new Map([[1, 1]]));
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
    const notes = steps[0]?.notes ?? [];
    expect(Mistakes.handOfKey(47, notes)).toBe("LeftHand");
  });

  it("is undefined when there are no notes", () => {
    expect(Mistakes.handOfKey(52, [])).toBeUndefined();
  });
});

/** A right-hand G struck over a left-hand chord of F, C, and A held from before. */
const struckOverChord = [note("RightHand", 79)];
const heldUnder = [...struckOverChord, ...chord("LeftHand", [41, 48, 57])];

describe("Progress.Mistakes.handOfKey for a key octaves away from a struck note", () => {
  it("is the hand that strikes that note, though another hand's note is nearer", () => {
    expect(Mistakes.handOfKey(67, struckOverChord, heldUnder)).toBe(
      "RightHand",
    );
  });

  it("is the hand of the nearest note when both hands strike notes octaves away", () => {
    const both = [note("RightHand", 84), note("LeftHand", 48)];
    expect(Mistakes.handOfKey(60, both)).toBe("LeftHand");
  });

  it("is the hand of the nearest note when only a held note lies octaves away", () => {
    expect(
      Mistakes.handOfKey(
        65,
        [note("RightHand", 69)],
        [note("RightHand", 69), note("LeftHand", 53)],
      ),
    ).toBe("RightHand");
  });
});

/** A measure in which the left hand holds a chord struck on the first beat while the right hand goes on alone. */
const heldChord = [
  step(0, 0, [note("RightHand", 72), ...chord("LeftHand", [43, 50, 55])]),
  step(1, 0.25, [note("RightHand", 71)]),
  step(2, 0.5, [note("RightHand", 69)]),
];

describe("Progress.Mistakes.handReferenceNotes", () => {
  it("takes the notes of each hand at the step", () => {
    expect(Mistakes.handReferenceNotes("Both", heldChord, 0)).toEqual(
      heldChord[0]?.notes,
    );
  });

  it("takes, for a hand without notes at the step, the notes it played last before it", () => {
    expect(Mistakes.handReferenceNotes("Both", heldChord, 2)).toEqual([
      note("RightHand", 69),
      ...chord("LeftHand", [43, 50, 55]),
    ]);
  });

  it("leaves out the hands the run does not play", () => {
    expect(Mistakes.handReferenceNotes("RightOnly", heldChord, 2)).toEqual([
      note("RightHand", 69),
    ]);
  });
});

describe("Progress.Mistakes.handReferenceNotes before a hand's first notes", () => {
  it("takes, for a hand that has not yet played, the notes it plays first after the step", () => {
    const pickup = [
      step(0, 0, [note("RightHand", 74)]),
      step(1, 0.25, [note("RightHand", 67), note("LeftHand", 43)]),
    ];
    expect(Mistakes.handReferenceNotes("Both", pickup, 0)).toEqual([
      note("RightHand", 74),
      note("LeftHand", 43),
    ]);
  });
});
