import { note, step } from "#state/fixtures.ts";
import * as PieceStumble from "#state/page/pieceStumble.ts";
import type { StepMistakes } from "#state/progress/mistakes.ts";
import type { Step } from "#state/score/step.ts";

/** The steps of sixteen measures, four quarter notes each in both hands, from measure 1. */
function measures() {
  return Array.from({ length: 64 }, (_, index) =>
    step(index, index * 0.25, [note("RightHand", 72), note("LeftHand", 48)]),
  );
}

/** Wrong keys near the right hand's note at the given step, `count` of them. */
function wrongAt(stepIndex: number, count: number): StepMistakes {
  return {
    step: stepIndex,
    wrong: Array.from({ length: count }, (_, each) => 73 + each),
    missed: [],
  };
}

/** The watch after a run from measure 1 reaches the given step with the given mistakes. */
function watchAt(
  reached: number,
  mistakes: readonly StepMistakes[],
  watch: PieceStumble.Watch = PieceStumble.unwatched,
) {
  return watchPlaying(measures().slice(0, reached + 1), mistakes, watch);
}

/** The watch after a run over the given steps of the piece, the last of them reached, with the given mistakes. */
function watchPlaying(
  played: readonly Step[],
  mistakes: readonly StepMistakes[],
  watch: PieceStumble.Watch = PieceStumble.unwatched,
  runSteps: readonly Step[] = measures(),
) {
  return PieceStumble.watched(
    watch,
    { hands: "Both", tempoPercent: 100, steps: played, mistakes },
    runSteps,
    measures(),
  );
}

describe("PieceStumble.watched", () => {
  it("offers three mistakes in the measure reached, with the measure before it", () => {
    expect(watchAt(21, [wrongAt(21, 3)]).current?.offer.range).toEqual({
      first: 5,
      last: 6,
    });
  });

  it("offers three mistakes over the measure reached and the one before it", () => {
    expect(
      watchAt(21, [wrongAt(18, 2), wrongAt(21, 1)]).current?.offer.range,
    ).toEqual({ first: 4, last: 6 });
  });

  it("offers nothing for two mistakes", () => {
    expect(watchAt(21, [wrongAt(18, 1), wrongAt(21, 1)]).current).toBe(
      undefined,
    );
  });

  it("offers nothing for mistakes two measures apart", () => {
    expect(watchAt(21, [wrongAt(14, 2), wrongAt(21, 1)]).current).toBe(
      undefined,
    );
  });

  it("offers nothing once the run has moved on from the mistakes", () => {
    expect(watchAt(25, [wrongAt(18, 3)]).current).toBe(undefined);
  });

  it("offers the hand that made the mistakes", () => {
    expect(watchAt(21, [wrongAt(21, 3)]).current?.offer.hands).toBe(
      "RightOnly",
    );
  });

  it("keeps the offer through the measure after the stumble", () => {
    const first = watchAt(21, [wrongAt(21, 3)]);
    expect(watchAt(27, [wrongAt(21, 3)], first).current).toBe(first.current);
  });

  it("withdraws the offer past the measure after the stumble", () => {
    const first = watchAt(21, [wrongAt(21, 3)]);
    expect(watchAt(28, [wrongAt(21, 3)], first).current).toBe(undefined);
  });

  it("offers a later stumble once an earlier one is withdrawn", () => {
    const mistakes = [wrongAt(21, 3)];
    const withdrawn = watchAt(28, mistakes, watchAt(21, mistakes));
    expect(
      watchAt(29, [...mistakes, wrongAt(29, 3)], withdrawn).current?.offer
        .range,
    ).toEqual({ first: 7, last: 8 });
  });

  it("does not count mistakes in measures offered before toward a new stumble", () => {
    const mistakes = [wrongAt(21, 3)];
    const first = watchAt(21, mistakes);
    expect(watchAt(25, [...mistakes, wrongAt(25, 2)], first).current).toBe(
      first.current,
    );
  });

  it("widens the offer to cover a new stumble in the measure after", () => {
    const mistakes = [wrongAt(21, 3)];
    const later = [...mistakes, wrongAt(25, 3)];
    expect(
      watchAt(25, later, watchAt(21, mistakes)).current?.offer.range,
    ).toEqual({ first: 5, last: 7 });
  });

  it("does not offer a measure offered before again", () => {
    const mistakes = [wrongAt(21, 3)];
    const withdrawn = { ...watchAt(21, mistakes), current: undefined };
    expect(
      watchAt(22, [wrongAt(21, 3), wrongAt(22, 3)], withdrawn).current,
    ).toBe(undefined);
  });

  describe("when the measures before the stumble have mistakes too", () => {
    it("reaches back over them", () => {
      const mistakes = [
        wrongAt(36, 1),
        wrongAt(40, 1),
        wrongAt(44, 1),
        wrongAt(48, 3),
      ];
      expect(watchAt(48, mistakes).current?.offer.range).toEqual({
        first: 9,
        last: 13,
      });
    });

    it("stops at a measure without mistakes", () => {
      const mistakes = [wrongAt(36, 1), wrongAt(44, 1), wrongAt(48, 3)];
      expect(watchAt(48, mistakes).current?.offer.range).toEqual({
        first: 11,
        last: 13,
      });
    });

    it("stops at four measures", () => {
      const mistakes = [
        wrongAt(32, 1),
        wrongAt(36, 1),
        wrongAt(40, 1),
        wrongAt(44, 1),
        wrongAt(48, 3),
      ];
      expect(watchAt(48, mistakes).current?.offer.range).toEqual({
        first: 9,
        last: 13,
      });
    });

    it("stops at a jump from a measure not written just before", () => {
      const steps = measures();
      const played = [...steps.slice(32, 40), ...steps.slice(44, 49)];
      const mistakes = [wrongAt(36, 1), wrongAt(44, 1), wrongAt(48, 3)];
      expect(watchPlaying(played, mistakes).current?.offer.range).toEqual({
        first: 11,
        last: 13,
      });
    });

    it("leaves out the earliest of them when the widened offer would cover more than half the run", () => {
      const steps = measures();
      const mistakes = [
        wrongAt(16, 1),
        wrongAt(20, 1),
        wrongAt(24, 1),
        wrongAt(28, 3),
      ];
      const watch = watchPlaying(
        steps.slice(0, 29),
        mistakes,
        PieceStumble.unwatched,
        steps.slice(0, 32),
      );
      expect(watch.current?.offer.range).toEqual({ first: 5, last: 8 });
    });

    it("widens the offer to cover an earlier stumble just before", () => {
      const mistakes = [wrongAt(44, 3)];
      const later = [...mistakes, wrongAt(48, 3)];
      expect(
        watchAt(48, later, watchAt(44, mistakes)).current?.offer.range,
      ).toEqual({ first: 11, last: 13 });
    });

    it("records the widened measures as offered", () => {
      const mistakes = [wrongAt(36, 1), wrongAt(40, 1), wrongAt(48, 3)];
      expect(watchAt(48, mistakes.concat(wrongAt(44, 1))).offered).toEqual([
        { first: 10, last: 13 },
      ]);
    });
  });
});
