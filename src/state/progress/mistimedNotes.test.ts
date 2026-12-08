import { note, step } from "#state/fixtures.ts";
import { withoutMistimedNotes } from "#state/progress/mistimedNotes.ts";

/** Four steps, each with a right-hand note rising from C and a left-hand C below. */
const steps = [60, 62, 64, 65].map((midi, index) =>
  step(index, index * 0.25, [note("RightHand", midi), note("LeftHand", 48)]),
);

/** Four steps alternating between the left hand alone and the right hand alone. */
const alternating = [48, 64, 50, 65].map((midi, index) =>
  step(index, index * 0.25, [
    note(index % 2 === 0 ? "LeftHand" : "RightHand", midi),
  ]),
);

describe("Progress.withoutMistimedNotes", () => {
  it("drops a wrong key that is a note of the same hand missed at the step before", () => {
    expect(
      withoutMistimedNotes("Both", steps, [
        { step: 1, wrong: [], missed: [62] },
        { step: 2, wrong: [62], missed: [64] },
      ]),
    ).toEqual([
      { step: 1, wrong: [], missed: [62] },
      { step: 2, wrong: [], missed: [64] },
    ]);
  });

  it("drops a wrong key that is a note of the same hand missed at the step after", () => {
    expect(
      withoutMistimedNotes("Both", steps, [
        { step: 1, wrong: [64], missed: [62] },
        { step: 2, wrong: [], missed: [64] },
      ]),
    ).toEqual([
      { step: 1, wrong: [], missed: [62] },
      { step: 2, wrong: [], missed: [64] },
    ]);
  });

  it("leaves out a step left with no mistakes", () => {
    expect(
      withoutMistimedNotes("Both", steps, [
        { step: 1, wrong: [], missed: [62] },
        { step: 2, wrong: [62], missed: [] },
      ]),
    ).toEqual([{ step: 1, wrong: [], missed: [62] }]);
  });

  it("keeps a wrong key that is a note missed two steps away", () => {
    expect(
      withoutMistimedNotes("Both", steps, [
        { step: 0, wrong: [], missed: [60] },
        { step: 2, wrong: [60], missed: [] },
      ]),
    ).toEqual([
      { step: 0, wrong: [], missed: [60] },
      { step: 2, wrong: [60], missed: [] },
    ]);
  });

  it("keeps a wrong key nearer the other hand's notes than the missed note's hand", () => {
    const lowMiss = [
      step(0, 0, [note("RightHand", 60), note("LeftHand", 52)]),
      step(1, 0.25, [note("RightHand", 72), note("LeftHand", 56)]),
    ];
    expect(
      withoutMistimedNotes("Both", lowMiss, [
        { step: 0, wrong: [], missed: [60] },
        { step: 1, wrong: [60], missed: [] },
      ]),
    ).toEqual([
      { step: 0, wrong: [], missed: [60] },
      { step: 1, wrong: [60], missed: [] },
    ]);
  });

  it("drops a wrong key at a step where its hand does not play", () => {
    expect(
      withoutMistimedNotes("Both", alternating, [
        { step: 1, wrong: [], missed: [64] },
        { step: 2, wrong: [64], missed: [] },
      ]),
    ).toEqual([{ step: 1, wrong: [], missed: [64] }]);
  });
});
