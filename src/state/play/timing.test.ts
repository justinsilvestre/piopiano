import { note, step } from "#state/fixtures.ts";
import * as Timing from "#state/play/timing.ts";
import type { Hands } from "#state/score/hand.ts";
import type { Step } from "#state/score/step.ts";

/** Quarter notes at 120 beats per minute, so that each lasts half a second, with one note in each hand at the start. */
const quarterNotes: readonly Step[] = [
  step(0, 0, [note("RightHand", 60), note("LeftHand", 48)]),
  step(1, 0.25, [note("RightHand", 62)]),
  step(2, 0.5, [note("RightHand", 64)]),
];

const fourFour = { beats: 4, beatType: 4 };

const options = (hands: Hands, tempoPercent = 100) => ({
  hands,
  tempoPercent,
});

describe("Play.Timing", () => {
  describe("beat", () => {
    it("lasts as long as the first step's beat at its tempo", () => {
      expect(Timing.beat(options("Both"), quarterNotes)?.seconds).toEqual(0.5);
    });

    it("stretches at a slower tempo", () => {
      expect(Timing.beat(options("Both", 50), quarterNotes)?.seconds).toEqual(
        1,
      );
    });

    it("counts the beats in a measure of the first step's time signature", () => {
      expect(Timing.beat(options("Both"), quarterNotes)?.perMeasure).toEqual(4);
    });

    it("counts dotted beats in compound meters", () => {
      const compound = quarterNotes.map((s) => ({
        ...s,
        beatLength: 0.375,
        timeSignature: { beats: 6, beatType: 8 },
      }));
      expect(Timing.beat(options("Both"), compound)?.perMeasure).toEqual(2);
    });

    it("is missing for no steps", () => {
      expect(Timing.beat(options("Both"), [])).toEqual(undefined);
    });
  });

  describe("plan", () => {
    describe("count-in", () => {
      it("lasts one measure at the first step's tempo", () => {
        expect(
          Timing.plan(fourFour, options("Both"), quarterNotes).countInSeconds,
        ).toBeCloseTo(2, 9);
      });

      it("stretches at a slower tempo", () => {
        expect(
          Timing.plan(fourFour, options("Both", 50), quarterNotes)
            .countInSeconds,
        ).toBeCloseTo(4, 9);
      });

      it("clicks once on each beat with the first accented", () => {
        expect(
          Timing.plan(fourFour, options("Both"), quarterNotes).countInClicks,
        ).toEqual([
          { atSeconds: 0, accented: true },
          { atSeconds: 0.5, accented: false },
          { atSeconds: 1, accented: false },
          { atSeconds: 1.5, accented: false },
        ]);
      });

      it("counts dotted beats in compound meters", () => {
        const compound = quarterNotes.map((s) => ({ ...s, beatLength: 0.375 }));
        expect(
          Timing.plan({ beats: 6, beatType: 8 }, options("Both"), compound)
            .countInClicks.length,
        ).toEqual(2);
      });

      it("is empty for no steps", () => {
        expect(
          Timing.plan(fourFour, options("Both"), []).countInClicks,
        ).toEqual([]);
      });
    });

    describe("due times", () => {
      it("follow the count-in", () => {
        expect(
          Timing.plan(fourFour, options("Both"), quarterNotes).dueTimes,
        ).toEqual([2, 2.5, 3]);
      });
    });

    describe("piece clicks", () => {
      it("follow the count-in", () => {
        expect(
          Timing.plan(fourFour, options("Both"), quarterNotes).pieceClicks.map(
            (click) => click.atSeconds,
          ),
        ).toEqual([2, 2.5, 3]);
      });
    });

    describe("accompaniment", () => {
      it("carries every step, then a closing step with an index of its own", () => {
        expect(
          Timing.plan(
            fourFour,
            options("RightOnly"),
            quarterNotes,
          ).accompaniment.map((scheduled) => scheduled.index),
        ).toEqual([0, 1, 2, 3]);
      });

      it("lasts until the last step's match window has closed", () => {
        const planned = Timing.plan(fourFour, options("Both"), quarterNotes);
        const lastScheduled = Math.max(
          ...planned.accompaniment.map((scheduled) => scheduled.atSeconds),
        );
        const lastDue = Math.max(...planned.dueTimes);
        expect(lastScheduled - lastDue).toBeGreaterThanOrEqual(
          planned.config.matchWindow - 1.0e-9,
        );
      });

      it("has no closing step when there are no steps", () => {
        expect(
          Timing.plan(fourFour, options("Both"), []).accompaniment,
        ).toEqual([]);
      });

      it("carries only the notes of the hand the user is not playing", () => {
        expect(
          Timing.plan(fourFour, options("RightOnly"), quarterNotes)
            .accompaniment.flatMap((scheduled) => scheduled.notes)
            .map((scheduledNote) => scheduledNote.midi),
        ).toEqual([48]);
      });

      it("carries no notes when the user plays both hands", () => {
        expect(
          Timing.plan(
            fourFour,
            options("Both"),
            quarterNotes,
          ).accompaniment.flatMap((scheduled) => scheduled.notes),
        ).toEqual([]);
      });
    });

    describe("engine settings", () => {
      it("allow half a beat to match a step", () => {
        expect(
          Timing.plan(fourFour, options("Both"), quarterNotes).config
            .matchWindow,
        ).toBeCloseTo(0.25, 9);
      });

      it("allow a quarter of a beat to be in time", () => {
        expect(
          Timing.plan(fourFour, options("Both"), quarterNotes).config
            .timingTolerance,
        ).toBeCloseTo(0.125, 9);
      });

      it("allow a chosen fraction of a beat to be in time", () => {
        expect(
          Timing.planWithTolerance(0.5, fourFour, options("Both"), quarterNotes)
            .config.timingTolerance,
        ).toBeCloseTo(0.25, 9);
      });

      it("score the hands the user plays", () => {
        expect(
          Timing.plan(fourFour, options("LeftOnly"), quarterNotes).config.hands,
        ).toEqual("LeftOnly");
      });
    });
  });
});
