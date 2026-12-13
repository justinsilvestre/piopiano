import { note, step } from "#state/fixtures.ts";
import type { Review } from "#state/page/pieceReview.ts";
import * as PieceTroubleSpot from "#state/page/pieceTroubleSpot.ts";
import type { StepMistakes } from "#state/progress/mistakes.ts";
import type { Hand } from "#state/score/hand.ts";
import * as Step from "#state/score/step.ts";

/** The steps of the given number of measures, four quarter notes each in both hands, from measure 1. */
function measures(count: number) {
  return Array.from({ length: count * 4 }, (_, index) =>
    step(index, index * 0.25, [note("RightHand", 72), note("LeftHand", 48)]),
  );
}

/** The steps of the given number of measures, four quarter notes each in one hand, from measure 1. */
function measuresIn(hand: Hand, count: number) {
  return Array.from({ length: count * 4 }, (_, index) =>
    step(index, index * 0.25, [note(hand, hand === "RightHand" ? 72 : 48)]),
  );
}

/**
 * The steps of six measures with a repeat of measures 1 to 3 and two endings, measure 4 the first and measure 5 the second,
 * in the order they are played: 1, 2, 3, 4, 1, 2, 3, 5, 6.
 */
function withEndings() {
  const written = measures(6);
  const order = [1, 2, 3, 4, 1, 2, 3, 5, 6].flatMap((number) =>
    written.filter((each) => each.measureNumber === number),
  );
  return order.map((each, index) => ({ ...each, index }));
}

/**
 * The steps of six measures with a repeat of measures 3 and 4 and two endings, measure 4 the first and measure 5 the second,
 * in the order they are played: 1, 2, 3, 4, 3, 5, 6.
 */
function withShortEndings() {
  const written = measures(6);
  const order = [1, 2, 3, 4, 3, 5, 6].flatMap((number) =>
    written.filter((each) => each.measureNumber === number),
  );
  return order.map((each, index) => ({ ...each, index }));
}

/** Two wrong keys near the given hand's note on the first step of a measure. */
function wrongIn(
  measureNumber: number,
  hand: "RightHand" | "LeftHand" = "RightHand",
): StepMistakes {
  const midi = hand === "RightHand" ? 73 : 49;
  return { step: (measureNumber - 1) * 4, wrong: [midi, midi + 1], missed: [] };
}

/** A run with both hands over the first `played` of twelve measures. */
function review(played: number, mistakes: readonly StepMistakes[]): Review {
  return {
    hands: "Both",
    tempoPercent: 100,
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

  it("begins at the spot when the run began at it", () => {
    const steps = measures(12);
    expect(
      PieceTroubleSpot.offer(
        { ...review(0, [wrongIn(5)]), steps: steps.slice(16) },
        steps,
      )?.range,
    ).toEqual({ first: 5, last: 5 });
  });

  it("begins at the spot when the run did not play the measure before it just before it", () => {
    const steps = measures(12);
    expect(
      PieceTroubleSpot.offer(
        {
          ...review(0, [wrongIn(5)]),
          steps: [...steps.slice(0, 12), ...steps.slice(16)],
        },
        steps,
      )?.range,
    ).toEqual({ first: 5, last: 5 });
  });

  it("keeps the spot apart from its lead-in measure", () => {
    expect(
      PieceTroubleSpot.offer(review(12, [wrongIn(5), wrongIn(6)]), measures(12))
        ?.spot,
    ).toEqual({ first: 5, last: 6 });
  });

  it("does not count mistakes in the first measure of a run that came into it cold", () => {
    const steps = measures(12);
    expect(
      PieceTroubleSpot.offer(
        {
          ...review(0, [wrongIn(3), wrongIn(3), wrongIn(4)]),
          steps: steps.slice(8),
          coldStart: true,
        },
        steps,
      )?.spot,
    ).toEqual({ first: 4, last: 4 });
  });

  it("begins at the spot when no measure comes before it in the piece", () => {
    expect(
      PieceTroubleSpot.offer(review(12, [wrongIn(1)]), measures(12))?.range,
    ).toEqual({ first: 1, last: 1 });
  });

  it("leaves out the measure before when the spot is not played after it", () => {
    const steps = withEndings();
    expect(
      PieceTroubleSpot.offer(
        {
          hands: "Both",
          tempoPercent: 100,
          steps,
          mistakes: [{ ...wrongIn(1), step: 28 }],
        },
        steps,
      )?.range,
    ).toEqual({ first: 5, last: 5 });
  });

  it("is not made when the spot and the measure before it cover more than half the run", () => {
    expect(
      PieceTroubleSpot.offer(review(4, [wrongIn(2), wrongIn(3)]), measures(4)),
    ).toBeUndefined();
  });

  it("is made when the spot and the measure before it cover half the run", () => {
    expect(
      PieceTroubleSpot.offer(review(4, [wrongIn(3)]), measures(4))?.range,
    ).toEqual({ first: 2, last: 3 });
  });

  it("is made when a spot without a measure before it covers half the run", () => {
    expect(
      PieceTroubleSpot.offer(review(2, [wrongIn(1)]), measures(2))?.range,
    ).toEqual({ first: 1, last: 1 });
  });

  it("is made for a second ending that covers half the run on its own", () => {
    const steps = withShortEndings();
    expect(
      PieceTroubleSpot.offer(
        {
          hands: "Both",
          tempoPercent: 100,
          steps: Step.inSectionOnce(3, 5, steps),
          mistakes: [{ ...wrongIn(1), step: 20 }],
        },
        steps,
      )?.range,
    ).toEqual({ first: 5, last: 5 });
  });

  it("counts a measure played twice once among the measures the run played", () => {
    const once = measures(3);
    const twice = [
      ...once,
      ...once.map((given) => ({ ...given, index: given.index + 12 })),
    ];
    expect(
      PieceTroubleSpot.offer(
        {
          hands: "Both",
          tempoPercent: 100,
          steps: twice,
          mistakes: [wrongIn(2)],
        },
        twice,
      ),
    ).toBeUndefined();
  });

  it("names the hand it switches to when the run used both hands", () => {
    expect(
      PieceTroubleSpot.offer(
        review(12, [wrongIn(5, "LeftHand"), wrongIn(6, "LeftHand")]),
        measures(12),
      )?.switchesTo,
    ).toBe("LeftHand");
  });

  it("names no hand when the run already used that hand alone", () => {
    expect(
      PieceTroubleSpot.offer(
        { ...review(12, [wrongIn(5), wrongIn(6)]), hands: "RightOnly" },
        measures(12),
      )?.switchesTo,
    ).toBeUndefined();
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

  it("keeps the run's hands when only one hand plays in the spot", () => {
    const steps = measuresIn("RightHand", 12);
    expect(
      PieceTroubleSpot.offer(
        {
          hands: "Both",
          tempoPercent: 100,
          steps,
          mistakes: [wrongIn(5), wrongIn(6)],
        },
        steps,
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

/** A run with both hands over measures 3 to 7: the lead-in measure of a trouble spot over measures 4 to 6, the spot, and the measure it joins into. */
function spotReview(mistakes: readonly StepMistakes[]): Review {
  return { ...review(0, mistakes), steps: measures(7).slice(8) };
}

const spot = { first: 4, last: 6 };

describe("PieceTroubleSpot.offer within a larger trouble spot", () => {
  it("offers a smaller spot within the larger one, with its lead-in measure", () => {
    expect(
      PieceTroubleSpot.offer(spotReview([wrongIn(5)]), measures(12), spot)
        ?.range,
    ).toEqual({ first: 4, last: 5 });
  });

  it("may begin at the larger spot's lead-in measure", () => {
    expect(
      PieceTroubleSpot.offer(spotReview([wrongIn(4)]), measures(12), spot)
        ?.range,
    ).toEqual({ first: 3, last: 4 });
  });

  it("does not count mistakes in the larger spot's lead-in measure", () => {
    expect(
      PieceTroubleSpot.offer(
        spotReview([wrongIn(3), wrongIn(3), wrongIn(5)]),
        measures(12),
        spot,
      )?.spot,
    ).toEqual({ first: 5, last: 5 });
  });

  it("offers nothing for mistakes only in the larger spot's lead-in measure", () => {
    expect(
      PieceTroubleSpot.offer(spotReview([wrongIn(3)]), measures(12), spot),
    ).toBeUndefined();
  });

  it("does not count mistakes in the measure the larger spot joins into", () => {
    const joined = { step: 24, wrong: [73, 74, 75], missed: [] };
    expect(
      PieceTroubleSpot.offer(
        spotReview([wrongIn(5), joined]),
        measures(12),
        spot,
      )?.range,
    ).toEqual({ first: 4, last: 5 });
  });
});

describe("PieceTroubleSpot.counted", () => {
  it("keeps the mistakes of a run that did not come in cold", () => {
    expect(
      PieceTroubleSpot.counted(undefined, spotReview([wrongIn(3)])).mistakes,
    ).toHaveLength(1);
  });

  it("leaves out the mistakes in the first measure of a run that came in cold", () => {
    expect(
      PieceTroubleSpot.counted(undefined, {
        ...spotReview([wrongIn(3), wrongIn(4)]),
        coldStart: true,
      }).mistakes,
    ).toEqual([wrongIn(4)]);
  });

  it("keeps only the mistakes within the larger spot", () => {
    expect(
      PieceTroubleSpot.counted(
        spot,
        spotReview([wrongIn(3), wrongIn(5), wrongIn(7)]),
      ).mistakes,
    ).toEqual([wrongIn(5)]);
  });
});

describe("PieceTroubleSpot.insideOf", () => {
  const offer = (first: number, spotFirst: number, last: number) =>
    ({
      spot: { first: spotFirst, last },
      range: { first, last },
      hands: "Both",
      switchesTo: undefined,
    }) as const;

  it("keeps an offer within the larger spot", () => {
    expect(PieceTroubleSpot.insideOf(spot, offer(4, 5, 5))?.range).toEqual({
      first: 4,
      last: 5,
    });
  });

  it("keeps an offer that begins at the larger spot's lead-in measure", () => {
    expect(PieceTroubleSpot.insideOf(spot, offer(3, 4, 4))?.range).toEqual({
      first: 3,
      last: 4,
    });
  });

  it("drops an offer that reaches past the larger spot", () => {
    expect(PieceTroubleSpot.insideOf(spot, offer(6, 7, 7))).toBeUndefined();
  });

  it("drops an offer that begins before the larger spot", () => {
    expect(PieceTroubleSpot.insideOf(spot, offer(2, 3, 4))).toBeUndefined();
  });

  it("drops an offer of the whole larger spot", () => {
    expect(PieceTroubleSpot.insideOf(spot, offer(3, 4, 6))).toBeUndefined();
  });
});

describe("PieceTroubleSpot.withFollowingStep", () => {
  it("ends after the first step of the measure that follows", () => {
    const steps = measures(4);
    expect(
      PieceTroubleSpot.withFollowingStep(
        "Both",
        Step.inSectionOnce(2, 3, steps),
        steps,
      ).map((each) => each.index),
    ).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it("ends after the first step of the measure that follows in which the hands play", () => {
    const steps = measures(4).map((each) =>
      each.index === 12
        ? {
            ...each,
            notes: each.notes.filter((one) => one.hand === "LeftHand"),
          }
        : each,
    );
    expect(
      PieceTroubleSpot.withFollowingStep(
        "RightOnly",
        Step.inSectionOnce(2, 3, steps),
        steps,
      ).at(-1)?.index,
    ).toBe(13);
  });

  it("ends with the spot when the hands do not play in the measure that follows", () => {
    const steps = [
      ...measuresIn("RightHand", 3),
      ...measuresIn("LeftHand", 4).slice(12),
    ];
    expect(
      PieceTroubleSpot.withFollowingStep(
        "RightOnly",
        Step.inSectionOnce(2, 3, steps),
        steps,
      ).length,
    ).toBe(8);
  });

  it("ends with the piece when nothing follows", () => {
    const steps = measures(4);
    expect(
      PieceTroubleSpot.withFollowingStep(
        "Both",
        Step.inSectionOnce(3, 4, steps),
        steps,
      ).length,
    ).toBe(8);
  });
});
