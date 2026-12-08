import { describe, expect, it } from "vitest";
import { range } from "#core/basics.ts";
import { chord, note, step } from "#state/fixtures.ts";
import type { Review } from "#state/page/pieceReview.ts";
import * as PieceReview from "#state/page/pieceReview.ts";
import type { StepMistakes } from "#state/progress/mistakes.ts";

/** Six measures of four quarter notes in the right hand, with the given mistakes. */
function review(mistakes: readonly StepMistakes[]): Review {
  return {
    hands: "Both",
    tempoPercent: 100,
    steps: range(0, 23).map((index) =>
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

  it("joins three or more consecutive measures into a range", () => {
    expect(
      PieceReview.measuresSentence(
        review([wrongAt(0), wrongAt(4), wrongAt(8)]),
      ),
    ).toBe("Mistakes in measures 1–3");
  });

  it("names ranges and single measures together", () => {
    expect(
      PieceReview.measuresSentence(
        review([wrongAt(0), wrongAt(4), wrongAt(8), wrongAt(20)]),
      ),
    ).toBe("Mistakes in measures 1–3 and 6");
  });

  it("says nothing for a run without mistakes", () => {
    expect(PieceReview.measuresSentence(review([]))).toBeUndefined();
  });
});

describe("PieceReview.firstMeasure", () => {
  it("is the lowest-numbered measure with mistakes", () => {
    expect(PieceReview.firstMeasure(review([wrongAt(12), wrongAt(5)]))).toBe(2);
  });

  it("is undefined for a run without mistakes", () => {
    expect(PieceReview.firstMeasure(review([]))).toBeUndefined();
  });
});

describe("PieceReview.within", () => {
  it("keeps only the mistakes in the given measures", () => {
    expect(
      PieceReview.mistakeMeasuresAttribute(
        PieceReview.within(
          { first: 2, last: 3 },
          review([wrongAt(0), wrongAt(5), wrongAt(9), wrongAt(13)]),
        ),
      ),
    ).toBe("2:1,3:1");
  });
});

describe("PieceReview.marks", () => {
  it("marks the missed keys of each step with mistakes, and leaves its other notes unmarked", () => {
    expect(
      PieceReview.marks(review([{ step: 3, wrong: [70], missed: [63] }])),
    ).toEqual([{ index: 3, correct: [], wrong: [], missed: [63] }]);
  });
});

const wrongKeysAt = (index: number, wrong: number[]): StepMistakes => ({
  step: index,
  wrong,
  missed: [],
});

describe("PieceReview.wrongHeads", () => {
  it("draws a wrong key beside its step's note, a letter name higher for each letter it lies above", () => {
    expect(PieceReview.wrongHeads(review([wrongKeysAt(3, [65])]))).toEqual([
      { index: 3, midi: 63, letterSteps: 2, tone: "Wrong" },
    ]);
  });

  it("writes the accidental a wrong key needs", () => {
    expect(PieceReview.wrongHeads(review([wrongKeysAt(3, [66])]))).toEqual([
      { index: 3, midi: 63, letterSteps: 2, accidental: "♯", tone: "Wrong" },
    ]);
  });

  it("writes a natural where an earlier note in the measure altered the letter", () => {
    expect(PieceReview.wrongHeads(review([wrongKeysAt(3, [60])]))).toEqual([
      { index: 3, midi: 63, letterSteps: -1, accidental: "♮", tone: "Wrong" },
    ]);
  });

  it("draws one head for a key played wrongly more than once", () => {
    expect(
      PieceReview.wrongHeads(review([wrongKeysAt(3, [65, 65])])),
    ).toHaveLength(1);
  });

  it("draws a head for each wrong key at a step", () => {
    expect(
      PieceReview.wrongHeads(review([wrongKeysAt(3, [65, 58])])),
    ).toHaveLength(2);
  });

  it("measures a wrong key from the step's note nearest to it", () => {
    expect(
      PieceReview.wrongHeads({
        hands: "Both",
        tempoPercent: 100,
        steps: [step(0, 0, [note("LeftHand", 48), note("RightHand", 72)])],
        mistakes: [wrongKeysAt(0, [71])],
      }),
    ).toEqual([{ index: 0, midi: 72, letterSteps: -1, tone: "Wrong" }]);
  });

  it("leaves out steps the review does not hold", () => {
    expect(PieceReview.wrongHeads(review([wrongKeysAt(40, [65])]))).toEqual([]);
  });
});

/** A measure of four quarter notes played twice, as under repeat signs, with the given mistakes. */
function repeatedReview(mistakes: readonly StepMistakes[]): Review {
  const measure = range(0, 3).map((index) =>
    step(index, index * 0.25, [note("RightHand", 60 + 2 * index)]),
  );
  const again = measure.map((each) => ({
    ...each,
    index: each.index + 4,
    performedAt: each.performedAt + 1,
  }));
  return {
    hands: "Both",
    tempoPercent: 100,
    steps: [...measure, ...again],
    mistakes,
  };
}

describe("PieceReview.wrongHeads in a repeated measure", () => {
  it("draws one head for the same wrong key played at the same note in both passes", () => {
    expect(
      PieceReview.wrongHeads(
        repeatedReview([wrongKeysAt(1, [63]), wrongKeysAt(5, [63])]),
      ),
    ).toHaveLength(1);
  });

  it("draws a head for each different wrong key played at the same note in the two passes", () => {
    expect(
      PieceReview.wrongHeads(
        repeatedReview([wrongKeysAt(1, [63]), wrongKeysAt(5, [61])]),
      ),
    ).toHaveLength(2);
  });
});

/** A measure in which the left hand holds a chord struck on the first beat while the right hand goes on alone. */
const heldChord = [
  step(0, 0, [note("RightHand", 72), ...chord("LeftHand", [43, 50, 55])]),
  step(1, 0.25, [note("RightHand", 71)]),
  step(2, 0.5, [note("RightHand", 69)]),
];

describe("PieceReview.wrongHeads for a hand without a note at the step", () => {
  it("draws the key on its hand's staff, measured from the staff's top line", () => {
    expect(
      PieceReview.wrongHeads({
        hands: "Both",
        tempoPercent: 100,
        steps: heldChord,
        mistakes: [wrongKeysAt(2, [51])],
      }),
    ).toEqual([
      {
        index: 2,
        staff: "lower",
        letterSteps: -3,
        accidental: "♭",
        tone: "Wrong",
      },
    ]);
  });

  it("measures the key from the step's nearest note when the hand's staff has no treble or bass clef", () => {
    const otherClef = heldChord.map((each) => ({
      ...each,
      clefs: { upper: "Treble", lower: "OtherClef" } as const,
    }));
    expect(
      PieceReview.wrongHeads({
        hands: "Both",
        tempoPercent: 100,
        steps: otherClef,
        mistakes: [wrongKeysAt(2, [51])],
      }),
    ).toEqual([
      {
        index: 2,
        midi: 69,
        letterSteps: -10,
        accidental: "♭",
        tone: "Wrong",
      },
    ]);
  });
});

describe("PieceReview.wrongHeads under an octave sign", () => {
  it("draws the key on its hand's staff as written under the sign its hand last played under", () => {
    const shifted = heldChord.map((each) => ({
      ...each,
      notes: each.notes.map((eachNote) =>
        eachNote.hand === "LeftHand"
          ? { ...eachNote, octaveShift: -1 }
          : eachNote,
      ),
    }));
    expect(
      PieceReview.wrongHeads({
        hands: "Both",
        tempoPercent: 100,
        steps: shifted,
        mistakes: [wrongKeysAt(2, [51])],
      }),
    ).toEqual([
      {
        index: 2,
        staff: "lower",
        letterSteps: 4,
        accidental: "♭",
        tone: "Wrong",
      },
    ]);
  });
});
