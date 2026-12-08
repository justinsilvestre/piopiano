import { describe, expect, it } from "vitest";
import { range } from "#core/basics.ts";
import { note, step } from "#state/fixtures.ts";
import type { Review } from "#state/page/pieceReview.ts";
import * as PieceReview from "#state/page/pieceReview.ts";
import type { StepMistakes } from "#state/progress/mistakes.ts";

/** Four measures of four quarter notes in the right hand, with the given mistakes. */
function review(mistakes: readonly StepMistakes[]): Review {
  return {
    hands: "Both",
    steps: range(0, 15).map((index) =>
      step(index, index * 0.25, [note("RightHand", 60 + index)]),
    ),
    mistakes,
  };
}

const wrongAt = (index: number): StepMistakes => ({
  step: index,
  wrong: [50],
  missed: [],
});

describe("PieceReview.mistakeMeasuresAttribute", () => {
  it("lists each measure with mistakes and its count in measure order", () => {
    expect(
      PieceReview.mistakeMeasuresAttribute(
        review([wrongAt(12), wrongAt(1), wrongAt(2)]),
      ),
    ).toBe("1:2,4:1");
  });

  it("is empty without a review", () => {
    expect(PieceReview.mistakeMeasuresAttribute(undefined)).toBe("");
  });
});

describe("PieceReview.measuresSentence", () => {
  it("names one measure", () => {
    expect(PieceReview.measuresSentence(review([wrongAt(5)]))).toBe(
      "Mistakes in measure 2",
    );
  });

  it("names several measures in order", () => {
    expect(
      PieceReview.measuresSentence(
        review([wrongAt(12), wrongAt(0), wrongAt(5)]),
      ),
    ).toBe("Mistakes in measures 1, 2, and 4");
  });

  it("says nothing for a run without mistakes", () => {
    expect(PieceReview.measuresSentence(review([]))).toBeUndefined();
  });
});

describe("PieceReview.marks", () => {
  it("marks the wrong and missed keys of each step with mistakes, and none as correct", () => {
    expect(
      PieceReview.marks(review([{ step: 3, wrong: [70], missed: [63] }])),
    ).toEqual([{ index: 3, correct: [], wrong: [70], missed: [63] }]);
  });
});
