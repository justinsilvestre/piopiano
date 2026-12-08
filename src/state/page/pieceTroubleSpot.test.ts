import { note, step } from "#state/fixtures.ts";
import type { Review } from "#state/page/pieceReview.ts";
import * as PieceTroubleSpot from "#state/page/pieceTroubleSpot.ts";
import type { StepMistakes } from "#state/progress/mistakes.ts";
import * as Step from "#state/score/step.ts";

/** The steps of the given number of measures, four quarter notes each in both hands, from measure 1. */
function measures(count: number) {
  return Array.from({ length: count * 4 }, (_, index) =>
    step(index, index * 0.25, [note("RightHand", 72), note("LeftHand", 48)]),
  );
}

/** Two wrong keys near the given hand's note on the first step of a measure. */
function wrongIn(
  measureNumber: number,
  hand: "RightHand" | "LeftHand" = "RightHand",
): StepMistakes {
  const midi = hand === "RightHand" ? 73 : 49;
  return { step: (measureNumber - 1) * 4, wrong: [midi, midi], missed: [] };
}

/** A run with both hands over the first `played` of twelve measures. */
function review(played: number, mistakes: readonly StepMistakes[]): Review {
  return {
    hands: "Both",
    steps: measures(played),
    mistakes,
  };
}

describe("PieceTroubleSpot.offer", () => {
  it("covers the trouble spot with the measure before it", () => {
    expect(
      PieceTroubleSpot.offer(review(12, [wrongIn(5), wrongIn(6)]), measures(12))
        ?.range,
    ).toEqual({ first: 4, last: 6 });
  });

  it("takes the measure before the run's range when the spot begins it", () => {
    const steps = measures(12);
    expect(
      PieceTroubleSpot.offer(
        { ...review(0, [wrongIn(5)]), steps: steps.slice(16) },
        steps,
      )?.range,
    ).toEqual({ first: 4, last: 5 });
  });

  it("begins at the spot when no measure comes before it in the piece", () => {
    expect(
      PieceTroubleSpot.offer(review(12, [wrongIn(1)]), measures(12))?.range,
    ).toEqual({ first: 1, last: 1 });
  });

  it("chooses the hand that made every mistake in the spot", () => {
    expect(
      PieceTroubleSpot.offer(
        review(12, [wrongIn(5, "LeftHand"), wrongIn(6, "LeftHand")]),
        measures(12),
      )?.hands,
    ).toBe("LeftOnly");
  });

  it("keeps the run's hands when both hands made mistakes in the spot", () => {
    expect(
      PieceTroubleSpot.offer(
        review(12, [wrongIn(5, "LeftHand"), wrongIn(6, "RightHand")]),
        measures(12),
      )?.hands,
    ).toBe("Both");
  });

  it("is not made when the mistakes are spread across the run", () => {
    expect(
      PieceTroubleSpot.offer(
        review(4, [wrongIn(1), wrongIn(2), wrongIn(3), wrongIn(4)]),
        measures(4),
      ),
    ).toBeUndefined();
  });
});

describe("PieceTroubleSpot.withFollowingStep", () => {
  it("ends after the first step of the measure that follows", () => {
    const steps = measures(4);
    expect(
      PieceTroubleSpot.withFollowingStep(
        Step.inSectionOnce(2, 3, steps),
        steps,
      ).map((each) => each.index),
    ).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it("ends with the piece when nothing follows", () => {
    const steps = measures(4);
    expect(
      PieceTroubleSpot.withFollowingStep(Step.inSectionOnce(3, 4, steps), steps)
        .length,
    ).toBe(8);
  });
});
