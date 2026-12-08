import type { Attempt as ProgressAttempt } from "#state/progress/attempt.ts";
import { scaleC } from "#state/scales/attemptFixtures.ts";
import type { Item as ItemType } from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";
import * as ScoreRun from "#state/scales/scoreRun.ts";
import * as Speed from "#state/scales/speed.ts";
import type { Hands } from "#state/score/hand.ts";

const level = 3;

const handsTogether: ItemType = {
  ...scaleC,
  hands: {
    kind: "Together",
    motion: "Similar",
    left: { letter: "C", alteration: 0 },
    right: { letter: "C", alteration: 0 },
  },
};

/** A Perform run through the whole of the item's score with the given hands. */
function run(item: ItemType, hands: Hands): ProgressAttempt {
  return {
    id: "run",
    pieceId: Item.id(item),
    sectionId: Item.id(item),
    mode: "PerformMode",
    hands,
    tempoPercent: 50,
    accuracy: 0.4,
    timing: 0.7,
    wrongNotes: 3,
    stepsPlayed: 15,
    startedAt: 5000,
    durationMs: 9000,
    mistakes: undefined,
    partialFrom: undefined,
  };
}

function inSection(attempt: ProgressAttempt): ProgressAttempt {
  return { ...attempt, sectionId: "section" };
}

describe("Scales.ScoreRun.toAttempt", () => {
  describe("for a one-hand item", () => {
    it("records a run with that hand as played from the score", () => {
      expect(
        ScoreRun.toAttempt(level, scaleC, run(scaleC, "RightOnly"))?.kind,
      ).toEqual("FromScore");
    });

    it("records a run with both hands, since its score holds only that hand", () => {
      expect(
        ScoreRun.toAttempt(level, scaleC, run(scaleC, "Both"))?.kind,
      ).toEqual("FromScore");
    });

    it("records nothing for a run with the other hand", () => {
      expect(
        ScoreRun.toAttempt(level, scaleC, run(scaleC, "LeftOnly")),
      ).toEqual(undefined);
    });
  });

  describe("for a hands-together item", () => {
    it("records a run with both hands", () => {
      expect(
        ScoreRun.toAttempt(level, handsTogether, run(handsTogether, "Both"))
          ?.kind,
      ).toEqual("FromScore");
    });

    it("records nothing for a run with one hand", () => {
      expect(
        ScoreRun.toAttempt(
          level,
          handsTogether,
          run(handsTogether, "RightOnly"),
        ),
      ).toEqual(undefined);
    });
  });

  describe("for a run of a part of the score", () => {
    it("records nothing", () => {
      expect(
        ScoreRun.toAttempt(level, scaleC, inSection(run(scaleC, "RightOnly"))),
      ).toEqual(undefined);
    });
  });

  describe("for a recorded run", () => {
    const recorded = () =>
      ScoreRun.toAttempt(level, scaleC, run(scaleC, "RightOnly"));

    it("names the item", () => {
      expect(recorded()?.itemId).toEqual(Item.id(scaleC));
    });

    it("keeps the run's id", () => {
      expect(recorded()?.id).toEqual("run");
    });

    it("takes the notes score from the run's accuracy", () => {
      expect(recorded()?.notes).toEqual(0.4);
    });

    it("keeps the run's timing", () => {
      expect(recorded()?.timing).toEqual(0.7);
    });

    it("records the level", () => {
      expect(recorded()?.level).toEqual(level);
    });

    it("records the tempo played at in beats per minute", () => {
      expect(recorded()?.tempoBpm).toEqual(
        Math.round(Speed.beatsPerMinute(level, scaleC) / 2),
      );
    });

    it("keeps the run's start", () => {
      expect(recorded()?.startedAt).toEqual(5000);
    });

    it("keeps the run's duration", () => {
      expect(recorded()?.durationMs).toEqual(9000);
    });
  });
});
