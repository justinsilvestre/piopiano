import { note, rest, step, tied } from "#state/fixtures.ts";
import * as Schedule from "#state/score/schedule.ts";
import type { Step } from "#state/score/step.ts";

/** At 120 beats per minute a quarter note lasts half a second. */
const quarterNotes = [
  step(0, 0, [note("RightHand", 60)]),
  step(1, 0.25, [note("RightHand", 62)]),
  step(2, 0.5, [note("LeftHand", 48)]),
] satisfies readonly Step[];

function withoutTempo(given: Step): Step {
  return { ...given, bpm: 0 };
}

describe("Score.Schedule", () => {
  describe("build", () => {
    it("places steps at the written tempo", () => {
      expect(
        Schedule.build({ hands: "Both", tempoPercent: 100 }, quarterNotes).map(
          (scheduled) => scheduled.atSeconds,
        ),
      ).toEqual([0, 0.5, 1]);
    });

    it("stretches time at a slower tempo", () => {
      expect(
        Schedule.build({ hands: "Both", tempoPercent: 50 }, quarterNotes).map(
          (scheduled) => scheduled.atSeconds,
        ),
      ).toEqual([0, 1, 2]);
    });

    it("gives notes their written duration in seconds", () => {
      expect(
        Schedule.build({ hands: "Both", tempoPercent: 100 }, quarterNotes)
          .flatMap((scheduled) => scheduled.notes)
          .map((scheduled) => scheduled.durationSeconds),
      ).toEqual([0.5, 0.5, 0.5]);
    });

    it("leaves out the other hand's notes", () => {
      expect(
        Schedule.build(
          { hands: "RightOnly", tempoPercent: 100 },
          quarterNotes,
        ).map((scheduled) => scheduled.notes.length),
      ).toEqual([1, 1, 0]);
    });

    it("does not strike tied continuations again", () => {
      expect(
        Schedule.build({ hands: "Both", tempoPercent: 100 }, [
          step(0, 0, [note("RightHand", 60)]),
          step(1, 0.25, [tied("RightHand", 60)]),
        ]).map((scheduled) => scheduled.notes.length),
      ).toEqual([1, 0]);
    });

    it("keeps rests as silent steps so the cursor still moves", () => {
      expect(
        Schedule.build({ hands: "Both", tempoPercent: 100 }, [
          step(0, 0, [note("RightHand", 60)]),
          rest(1, 0.25),
          step(2, 0.5, [note("RightHand", 62)]),
        ]).map((scheduled) => scheduled.index),
      ).toEqual([0, 1, 2]);
    });

    it("times a step after a repeat sign by its place in the performance", () => {
      expect(
        Schedule.build({ hands: "Both", tempoPercent: 100 }, [
          step(0, 0, [note("RightHand", 60)]),
          step(1, 0.5, [note("RightHand", 62)]),
          { ...step(2, 0, [note("RightHand", 60)]), performedAt: 1 },
        ]).map((scheduled) => scheduled.atSeconds),
      ).toEqual([0, 1, 2]);
    });

    it("times a step past a skipped first ending by its place in the performance", () => {
      expect(
        Schedule.build({ hands: "Both", tempoPercent: 100 }, [
          step(0, 0, [note("RightHand", 60)]),
          { ...step(1, 2, [note("RightHand", 62)]), performedAt: 1 },
        ]).map((scheduled) => scheduled.atSeconds),
      ).toEqual([0, 2]);
    });

    it("falls back to a default tempo when the score has none", () => {
      expect(
        Schedule.build({ hands: "Both", tempoPercent: 100 }, [
          withoutTempo(step(0, 0, [note("RightHand", 60)])),
          step(1, 0.25, []),
        ]).map((scheduled) => scheduled.atSeconds),
      ).toEqual([0, 0.5]);
    });
  });

  describe("metronome clicks", () => {
    it("fall on every beat", () => {
      expect(
        Schedule.clicks({ hands: "Both", tempoPercent: 100 }, quarterNotes).map(
          (click) => click.atSeconds,
        ),
      ).toEqual([0, 0.5, 1]);
    });

    it("accent the first beat of the measure", () => {
      expect(
        Schedule.clicks({ hands: "Both", tempoPercent: 100 }, quarterNotes).map(
          (click) => click.accented,
        ),
      ).toEqual([true, false, false]);
    });

    it("fall on beats where no step begins", () => {
      expect(
        Schedule.clicks({ hands: "Both", tempoPercent: 100 }, [
          step(0, 0, [note("RightHand", 60)]),
          rest(1, 0.5),
        ]).map((click) => click.atSeconds),
      ).toEqual([0, 0.5, 1]);
    });

    it("count beats from the start of the measure rather than of the run", () => {
      expect(
        Schedule.clicks({ hands: "Both", tempoPercent: 100 }, [
          step(2, 0.5, [note("RightHand", 60)]),
        ]).map((click) => click.accented),
      ).toEqual([false]);
    });
  });
});
