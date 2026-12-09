import type { Attempt } from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import type { Hands } from "#state/score/hand.ts";

function learn(accuracy: number): Attempt {
  return {
    id: "a",
    pieceId: "p",
    sectionId: "s",
    mode: "LearnMode",
    hands: "Both",
    tempoPercent: 100,
    accuracy,
    timing: undefined,
    wrongNotes: 0,
    stepsPlayed: 10,
    startedAt: 0,
    durationMs: 1000,
    mistakes: undefined,
    partialFrom: undefined,
  };
}

function perform(
  accuracy: number,
  timing: number | undefined,
  tempoPercent: number,
): Attempt {
  return {
    id: "a",
    pieceId: "p",
    sectionId: "s",
    mode: "PerformMode",
    hands: "Both",
    tempoPercent,
    accuracy,
    timing,
    wrongNotes: 0,
    stepsPlayed: 10,
    startedAt: 0,
    durationMs: 1000,
    mistakes: undefined,
    partialFrom: undefined,
  };
}

function withWrongNotes(wrongNotes: number, attempt: Attempt): Attempt {
  return { ...attempt, wrongNotes };
}

function withHands(hands: Hands, attempt: Attempt): Attempt {
  return { ...attempt, hands };
}

function expectWithin(actual: number, expected: number) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1.0e-9);
}

describe("Progress.Score", () => {
  describe("learned", () => {
    it("counts a Perform run that beats every Learn run", () => {
      expect(
        Score.learned("Both", [learn(0.8), perform(1, 0.9, 100)])?.percent,
      ).toEqual(0.9);
    });

    it("keeps a Learn run that beats every Perform run", () => {
      expect(
        Score.learned("Both", [learn(0.95), perform(1, 0.9, 100)])?.percent,
      ).toEqual(0.95);
    });
  });

  describe("shown", () => {
    it("shows the Perform score", () => {
      expect(
        Score.shown("Both", [learn(0.8), perform(1, 0.9, 100)]).perform
          ?.percent,
      ).toEqual(0.9);
    });

    it("hides a Learn score no higher than the Perform score", () => {
      expect(
        Score.shown("Both", [learn(0.9), perform(1, 0.9, 100)]).learn,
      ).toBeUndefined();
    });

    it("shows a Learn score higher than the Perform score", () => {
      expect(
        Score.shown("Both", [learn(0.95), perform(1, 0.9, 100)]).learn?.percent,
      ).toEqual(0.95);
    });

    it("shows a Learn score when there is no Perform score", () => {
      expect(Score.shown("Both", [learn(0.5)]).learn?.percent).toEqual(0.5);
    });

    it("shows a perfect Learn score above an equal Perform score that is not perfect", () => {
      expect(
        Score.shown("Both", [learn(1), withWrongNotes(1, perform(1, 1, 100))])
          .learn?.perfect,
      ).toEqual(true);
    });

    it("counts only the given hands", () => {
      expect(
        Score.shown("Both", [
          learn(0.95),
          withHands("RightOnly", perform(1, 1, 100)),
        ]).learn?.percent,
      ).toEqual(0.95);
    });
  });

  describe("ofAttempt", () => {
    describe("in Learn mode", () => {
      it("scores the accuracy", () => {
        expectWithin(Score.ofAttempt(learn(0.8)).percent, 0.8);
      });

      it("is perfect with every note right and none wrong", () => {
        expect(Score.ofAttempt(learn(1)).perfect).toEqual(true);
      });

      it("is not perfect with a wrong note", () => {
        expect(Score.ofAttempt(withWrongNotes(1, learn(1))).perfect).toEqual(
          false,
        );
      });
    });

    describe("in Perform mode", () => {
      it("multiplies the notes by the share in time", () => {
        expectWithin(Score.ofAttempt(perform(0.9, 0.5, 100)).percent, 0.45);
      });

      it("scales by a tempo below full speed", () => {
        expectWithin(Score.ofAttempt(perform(1, 1, 60)).percent, 0.6);
      });

      it("does not reward a tempo above full speed", () => {
        expectWithin(Score.ofAttempt(perform(1, 1, 120)).percent, 1);
      });

      it("scores zero without a timing", () => {
        expectWithin(Score.ofAttempt(perform(0, undefined, 100)).percent, 0);
      });

      it("is perfect when clean and in time at full tempo", () => {
        expect(Score.ofAttempt(perform(1, 1, 100)).perfect).toEqual(true);
      });

      it("is not perfect below full tempo", () => {
        expect(Score.ofAttempt(perform(1, 1, 90)).perfect).toEqual(false);
      });
    });
  });

  describe("best", () => {
    it("is nothing without attempts in that mode", () => {
      expect(Score.best("PerformMode", "Both", [learn(1)])).toBeUndefined();
    });

    it("ignores attempts with other hands", () => {
      expect(
        Score.best("LearnMode", "Both", [withHands("RightOnly", learn(1))]),
      ).toBeUndefined();
    });

    it("is the best ever, however old", () => {
      expect(
        Score.best("LearnMode", "Both", [
          learn(0.5),
          learn(0.6),
          learn(0.7),
          learn(0.9),
        ])?.percent,
      ).toEqual(0.9);
    });

    it("ignores runs that did not cover the whole section", () => {
      expect(
        Score.best("LearnMode", "Both", [
          learn(0.5),
          { ...learn(1), partialFrom: 3 },
        ])?.percent,
      ).toEqual(0.5);
    });

    it("prefers a perfect run to an equal score", () => {
      expect(
        Score.best("LearnMode", "Both", [withWrongNotes(2, learn(1)), learn(1)])
          ?.perfect,
      ).toEqual(true);
    });
  });

  describe("medal", () => {
    it("is none below 70 percent", () => {
      expect(Score.medal({ percent: 0.69, perfect: false })).toBeUndefined();
    });

    it("is bronze from 70 percent", () => {
      expect(Score.medal({ percent: 0.7, perfect: false })).toEqual("Bronze");
    });

    it("is silver from 85 percent", () => {
      expect(Score.medal({ percent: 0.85, perfect: false })).toEqual("Silver");
    });

    it("is gold from 95 percent", () => {
      expect(Score.medal({ percent: 1, perfect: false })).toEqual("Gold");
    });

    it("is perfect for a perfect run", () => {
      expect(Score.medal({ percent: 1, perfect: true })).toEqual("Perfect");
    });
  });

  describe("nextMedal", () => {
    it("is bronze at 70 percent without a score", () => {
      expect(Score.nextMedal(undefined)).toEqual(["Bronze", 0.7]);
    });

    it("is gold at 95 percent after silver", () => {
      expect(Score.nextMedal({ percent: 0.88, perfect: false })).toEqual([
        "Gold",
        0.95,
      ]);
    });

    it("is perfect after gold", () => {
      expect(Score.nextMedal({ percent: 0.97, perfect: false })).toEqual([
        "Perfect",
        1,
      ]);
    });

    it("is nothing after perfect", () => {
      expect(Score.nextMedal({ percent: 1, perfect: true })).toBeUndefined();
    });
  });

  describe("percentLabel", () => {
    it("rounds down so a near miss never shows as 100 percent", () => {
      expect(Score.percentLabel(0.996)).toEqual("99%");
    });
  });

  describe("totalDurationMs", () => {
    it("adds up every attempt's duration", () => {
      expect(Score.totalDurationMs([learn(1), learn(0.5)])).toEqual(2000);
    });
  });
});
