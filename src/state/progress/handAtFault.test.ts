import { chord, note, step } from "#state/fixtures.ts";
import { handAtFault } from "#state/progress/handAtFault.ts";

/** Eight steps over two measures, each with a right-hand E and a left-hand C an octave and a third below. */
const steps = Array.from({ length: 8 }, (_, index) =>
  step(index, index * 0.25, [note("RightHand", 64), note("LeftHand", 48)]),
);

/** A measure whose first step has only a right-hand note, and whose other steps have both hands. */
const rightFirst = Array.from({ length: 4 }, (_, index) =>
  step(index, index * 0.25, [
    note("RightHand", 64),
    ...(index === 0 ? [] : [note("LeftHand", 48)]),
  ]),
);

/** A measure with only right-hand notes. */
const rightOnly = Array.from({ length: 4 }, (_, index) =>
  step(index, index * 0.25, [note("RightHand", 64)]),
);

const measure1 = { first: 1, last: 1 };

describe("Progress.handAtFault", () => {
  it("is the hand whose notes lie nearest to every wrong key", () => {
    expect(
      handAtFault("Both", steps, measure1, [
        { step: 0, wrong: [65], missed: [] },
        { step: 1, wrong: [62], missed: [] },
      ]),
    ).toBe("RightHand");
  });

  it("is the hand of every missed note", () => {
    expect(
      handAtFault("Both", steps, measure1, [
        { step: 2, wrong: [], missed: [48] },
      ]),
    ).toBe("LeftHand");
  });

  it("is undefined when mistakes belong to both hands", () => {
    expect(
      handAtFault("Both", steps, measure1, [
        { step: 0, wrong: [65], missed: [] },
        { step: 1, wrong: [], missed: [48] },
      ]),
    ).toBeUndefined();
  });

  it("is the hand whose first notes lie nearest to a wrong key played before that hand begins", () => {
    expect(
      handAtFault("Both", rightFirst, measure1, [
        { step: 0, wrong: [41], missed: [] },
      ]),
    ).toBe("LeftHand");
  });

  it("is undefined when only one hand has notes in the measures", () => {
    expect(
      handAtFault("Both", rightOnly, measure1, [
        { step: 0, wrong: [65], missed: [] },
      ]),
    ).toBeUndefined();
  });

  it("leaves out mistakes outside the measures", () => {
    expect(
      handAtFault("Both", steps, measure1, [
        { step: 0, wrong: [65], missed: [] },
        { step: 5, wrong: [], missed: [48] },
      ]),
    ).toBe("RightHand");
  });

  it("is undefined when there are no mistakes in the measures", () => {
    expect(handAtFault("Both", steps, measure1, [])).toBeUndefined();
  });
});

describe("Progress.handAtFault with a hand holding a note", () => {
  it("is the hand whose last notes lie nearest to a wrong key at a step where it does not strike", () => {
    const held = [
      step(0, 0, [note("RightHand", 72), note("LeftHand", 50)]),
      step(1, 0.25, [note("RightHand", 71)]),
      step(2, 0.5, [note("RightHand", 69), note("LeftHand", 50)]),
    ];
    expect(
      handAtFault("Both", held, measure1, [
        { step: 1, wrong: [51], missed: [] },
      ]),
    ).toBe("LeftHand");
  });

  it("is the hand that strikes a note an octave from a wrong key, though the held notes of the other hand are nearer", () => {
    const held = [
      step(0, 0, [note("RightHand", 81), ...chord("LeftHand", [41, 48, 57])]),
      step(1, 0.25, [note("RightHand", 79)]),
    ];
    expect(
      handAtFault("Both", held, measure1, [
        { step: 1, wrong: [67], missed: [79] },
      ]),
    ).toBe("RightHand");
  });
});
