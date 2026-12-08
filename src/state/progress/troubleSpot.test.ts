import { note, step } from "#state/fixtures.ts";
import type { StepMistakes } from "#state/progress/mistakes.ts";
import { troubleSpot } from "#state/progress/troubleSpot.ts";

/** The steps of a run over the given number of measures, four quarter notes each, from measure 1. */
function measures(count: number) {
  return Array.from({ length: count * 4 }, (_, index) =>
    step(index, index * 0.25, [note("RightHand", 60)]),
  );
}

/** The given number of distinct wrong keys on the first step of a measure. */
function wrongIn(measureNumber: number, count: number): StepMistakes {
  return {
    step: (measureNumber - 1) * 4,
    wrong: Array.from({ length: count }, (_, index) => 61 + index),
    missed: [],
  };
}

function spotIn(measureCount: number, mistakes: readonly StepMistakes[]) {
  return troubleSpot("Both", measures(measureCount), mistakes);
}

describe("Progress.troubleSpot", () => {
  it("is the troubled measure with the most mistakes", () => {
    expect(spotIn(12, [wrongIn(3, 2), wrongIn(8, 4)])).toEqual({
      first: 8,
      last: 8,
    });
  });

  it("joins the troubled measures beside it", () => {
    expect(spotIn(12, [wrongIn(4, 2), wrongIn(5, 3), wrongIn(6, 2)])).toEqual({
      first: 4,
      last: 6,
    });
  });

  it("leaves out a measure beside it with a single mistake", () => {
    expect(spotIn(12, [wrongIn(4, 1), wrongIn(5, 3)])).toEqual({
      first: 5,
      last: 5,
    });
  });

  it("covers at most four measures", () => {
    expect(
      spotIn(20, [
        wrongIn(3, 2),
        wrongIn(4, 2),
        wrongIn(5, 2),
        wrongIn(6, 5),
        wrongIn(7, 2),
        wrongIn(8, 2),
      ]),
    ).toEqual({ first: 3, last: 6 });
  });

  it("grows towards the neighbor with more mistakes", () => {
    expect(
      spotIn(20, [
        wrongIn(3, 2),
        wrongIn(4, 2),
        wrongIn(5, 2),
        wrongIn(6, 5),
        wrongIn(7, 3),
        wrongIn(8, 3),
      ]),
    ).toEqual({ first: 5, last: 8 });
  });

  it("picks the earliest of measures with as many mistakes", () => {
    expect(spotIn(12, [wrongIn(9, 3), wrongIn(2, 3)])).toEqual({
      first: 2,
      last: 2,
    });
  });

  it("is offered when mistakes gather in it with a stray one elsewhere", () => {
    expect(spotIn(16, [wrongIn(5, 3), wrongIn(6, 2), wrongIn(12, 1)])).toEqual({
      first: 5,
      last: 6,
    });
  });

  it("is undefined when it holds less than half the run's mistakes", () => {
    expect(
      spotIn(16, [
        wrongIn(2, 2),
        wrongIn(6, 2),
        wrongIn(10, 2),
        wrongIn(14, 2),
      ]),
    ).toBeUndefined();
  });

  it("is undefined when every measure has as many mistakes", () => {
    expect(
      spotIn(
        16,
        Array.from({ length: 16 }, (_, index) => wrongIn(index + 1, 2)),
      ),
    ).toBeUndefined();
  });

  it("is undefined when no measure has two mistakes", () => {
    expect(spotIn(12, [wrongIn(2, 1), wrongIn(5, 1)])).toBeUndefined();
  });

  it("is undefined when it and the measure before it cover more than half the run", () => {
    expect(spotIn(4, [wrongIn(2, 2), wrongIn(3, 2)])).toBeUndefined();
  });

  it("is offered when it and the measure before it cover half the run", () => {
    expect(spotIn(4, [wrongIn(3, 2)])).toEqual({ first: 3, last: 3 });
  });

  it("counts a measure played twice once among the measures the run played", () => {
    const once = measures(3);
    const twice = [
      ...once,
      ...once.map((given) => ({ ...given, index: given.index + 12 })),
    ];
    expect(troubleSpot("Both", twice, [wrongIn(2, 2)])).toBeUndefined();
  });
});
