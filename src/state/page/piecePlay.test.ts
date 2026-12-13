import { note, step } from "#state/fixtures.ts";
import * as PiecePlay from "#state/page/piecePlay.ts";
import type { Summary } from "#state/play/engine.ts";
import type { Step } from "#state/score/step.ts";

type Run = PiecePlay.Run;

/**
 * Quarter notes at 120 beats per minute in 4/4, so that the count-in lasts two seconds and each step half a second.
 * The steps are due 2, 2.5, and 3 seconds after the playback origin.
 */
const quarterNotes: readonly Step[] = [
  step(0, 0, [note("RightHand", 60), note("LeftHand", 48)]),
  step(1, 0.25, [note("RightHand", 62)]),
  step(2, 0.5, [note("RightHand", 64)]),
];

/** The wall-clock time of the playback origin, in milliseconds. */
const originMs = 10000;

/** A run of the fixture steps whose playback origin has been reported, after the given events. */
function runAfter(events: (run: Run) => Run): Run | undefined {
  const started = PiecePlay.start(
    {
      hands: "Both",
      tempoPercent: 100,
      metronome: false,
      output: { kind: "BuiltInSynth" },
      playOtherHand: true,
      now: 0,
    },
    quarterNotes,
  );
  return started && events(PiecePlay.withOrigin(originMs, started[0]));
}

/** A key struck the given number of seconds after the playback origin. */
const at =
  (seconds: number, midi: number) =>
  (run: Run): Run =>
    PiecePlay.strike(
      { kind: "Timed", value: originMs + Math.round(seconds * 1000) },
      midi,
      run,
    );

const then =
  (...events: ((run: Run) => Run)[]) =>
  (run: Run): Run =>
    events.reduce((current, event) => event(current), run);

const reach = (index: number) => (run: Run) => PiecePlay.reach(index, run);

const strikeUntimed = (midi: number) => (run: Run) =>
  PiecePlay.strike({ kind: "Untimed" }, midi, run);

/** Reaches each step in turn and strikes its notes the given number of seconds after it was due. */
const playedWithDelay = (delay: number) =>
  then(
    reach(0),
    at(2 + delay, 60),
    at(2 + delay, 48),
    reach(1),
    at(2.5 + delay, 62),
    reach(2),
    at(3 + delay, 64),
  );

/** Finishes the run after the given events and takes one of its scores, or -1 when the run did not start. */
function scoreAfter(
  score: (summary: Summary) => number,
  events: (run: Run) => Run,
): number {
  const run = runAfter(events);
  return run === undefined ? -1 : score(PiecePlay.finish(run));
}

/** The timing score, or -1 when there is none. */
const timingScore = (summary: Summary): number => summary.timing ?? -1;

describe("PiecePlay", () => {
  describe("finish", () => {
    describe("when every note is struck when due", () => {
      it("reports every note correct", () => {
        expect(
          scoreAfter((summary) => summary.notes, playedWithDelay(0)),
        ).toBeCloseTo(1, 9);
      });

      it("reports every note in time", () => {
        expect(scoreAfter(timingScore, playedWithDelay(0))).toBeCloseTo(1, 9);
      });

      it("reports an unbroken flow", () => {
        expect(
          scoreAfter((summary) => summary.flow, playedWithDelay(0)),
        ).toBeCloseTo(1, 9);
      });
    });

    describe("when every note is struck a fifth of a second late", () => {
      it("still reports every note correct", () => {
        expect(
          scoreAfter((summary) => summary.notes, playedWithDelay(0.2)),
        ).toBeCloseTo(1, 9);
      });

      it("reports no note in time", () => {
        expect(scoreAfter(timingScore, playedWithDelay(0.2))).toBeCloseTo(0, 9);
      });
    });

    it("reports a broken flow when a step gets no key at all", () => {
      expect(
        scoreAfter(
          (summary) => summary.flow,
          then(reach(0), at(2, 60), at(2, 48), reach(1), reach(2), at(3, 64)),
        ),
      ).toBeCloseTo(2 / 3, 9);
    });

    it("counts a key struck without a time at the current step's due time", () => {
      expect(
        scoreAfter(
          timingScore,
          then(
            reach(0),
            strikeUntimed(60),
            strikeUntimed(48),
            reach(1),
            strikeUntimed(62),
            reach(2),
            strikeUntimed(64),
          ),
        ),
      ).toBeCloseTo(1, 9);
    });
  });

  describe("earlierMarks", () => {
    it("lists the steps the cursor has passed", () => {
      const run = runAfter(playedWithDelay(0));
      expect(
        run && PiecePlay.earlierMarks(run).map((earlier) => earlier.index),
      ).toEqual([0, 1]);
    });

    it("marks the notes struck at a passed step", () => {
      const run = runAfter(playedWithDelay(0));
      expect(
        run &&
          [...(PiecePlay.earlierMarks(run)[0]?.marks.correct ?? [])].sort(),
      ).toEqual([48, 60]);
    });

    it("is unchanged by an index that belongs to no step", () => {
      const run = runAfter(then(playedWithDelay(0), reach(3)));
      expect(
        run && PiecePlay.earlierMarks(run).map((earlier) => earlier.index),
      ).toEqual([0, 1]);
    });
  });

  describe("reviewSoFar", () => {
    const reviewed = (events: (run: Run) => Run) => {
      const run = runAfter(events);
      return run && PiecePlay.reviewSoFar(run, 100);
    };

    it("covers the steps the cursor has reached", () => {
      expect(
        reviewed(then(reach(0), reach(1)))?.steps.map((step) => step.index),
      ).toEqual([0, 1]);
    });

    it("counts the unplayed notes of passed steps as missed", () => {
      expect(reviewed(then(reach(0), reach(1)))?.mistakes).toEqual([
        { step: 0, wrong: [], missed: [60, 48] },
      ]);
    });

    it("keeps a wrong key struck at the step the cursor is at", () => {
      expect(reviewed(then(playedWithDelay(0), at(3, 65)))?.mistakes).toEqual([
        { step: 2, wrong: [65], missed: [] },
      ]);
    });

    it("has nothing during the count-in", () => {
      expect(reviewed((started) => started)?.steps).toEqual([]);
    });
  });

  describe("closed", () => {
    it("marks as missed the notes of the last step reached, which nothing was struck for", () => {
      const run = runAfter(then(reach(0), reach(1), reach(2)));
      expect(run && PiecePlay.marks(PiecePlay.closed(run)).missed).toEqual([
        64,
      ]);
    });

    it("leaves the last step's marks open before it is closed", () => {
      const run = runAfter(then(reach(0), reach(1), reach(2)));
      expect(run && PiecePlay.marks(run).missed).toEqual([]);
    });
  });

  describe("cursorIndex", () => {
    it("is nothing during the count-in", () => {
      const run = runAfter((started) => started);
      expect(run && PiecePlay.cursorIndex(run)).toBeUndefined();
    });

    it("stays on the last step when an index that belongs to no step is reached", () => {
      const run = runAfter(then(playedWithDelay(0), reach(3)));
      expect(run && PiecePlay.cursorIndex(run)).toBe(2);
    });
  });

  describe("start", () => {
    it("plays the other hand's notes when the user plays one hand", () => {
      expect(playedMidis(true)).toEqual([48]);
    });

    it("plays no notes when the other hand is turned off", () => {
      expect(playedMidis(false)).toEqual([]);
    });

    it("still reaches every step when the other hand is turned off", () => {
      expect(playedStepIndexes(false)).toEqual(playedStepIndexes(true));
    });
  });

  describe("clicks", () => {
    it("with the metronome off, gives only the count-in", () => {
      const run = runAfter((started) => started);
      expect(run && PiecePlay.clicks(false, run).length).toBe(4);
    });

    it("with the metronome on, also clicks during the piece", () => {
      const run = runAfter((started) => started);
      expect(run && PiecePlay.clicks(true, run).length).toBeGreaterThan(4);
    });
  });
});

/** The steps the playback of a right-hand run plays, with the other hand turned on or off. */
function playedSteps(playOtherHand: boolean) {
  const effect = PiecePlay.start(
    {
      hands: "RightOnly",
      tempoPercent: 100,
      metronome: false,
      output: { kind: "BuiltInSynth" },
      playOtherHand,
      now: 0,
    },
    quarterNotes,
  )?.[1];
  return effect?.type === "startPlayback" ? effect.playback.steps : [];
}

const playedMidis = (playOtherHand: boolean) =>
  playedSteps(playOtherHand).flatMap((step) =>
    step.notes.map((note) => note.midi),
  );

const playedStepIndexes = (playOtherHand: boolean) =>
  playedSteps(playOtherHand).map((step) => step.index);
