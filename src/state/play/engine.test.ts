import { chord, lasting, note, rest, step, tied } from "#state/fixtures.ts";
import * as Engine from "#state/play/engine.ts";
import type { Hands } from "#state/score/hand.ts";
import type { Step } from "#state/score/step.ts";

function config(hands: Hands) {
  return {
    hands,
    matchWindow: 0.2,
    timingTolerance: 0.1,
  } satisfies Engine.Config;
}

/** Two right-hand quarter notes due at 1 and 1.5 seconds. */
const twoSteps = [
  [step(0, 0, [note("RightHand", 60)]), 1.0],
  [step(1, 0.25, [note("RightHand", 62)]), 1.5],
] as const satisfies readonly (readonly [Step, number])[];

function startBoth(timedSteps: readonly (readonly [Step, number])[]) {
  return Engine.start(config("Both"), timedSteps);
}

function strike(
  presses: readonly (readonly [number, number])[],
  engine: Engine.Engine,
): Engine.Engine {
  let current = engine;
  for (const [seconds, midi] of presses)
    current = Engine.noteOn(seconds, midi, current)[0];
  return current;
}

function eventOf(
  seconds: number,
  midi: number,
  engine: Engine.Engine,
): Engine.Event {
  return Engine.noteOn(seconds, midi, engine)[1];
}

function stepOf(event: Engine.Event): number | undefined {
  switch (event.kind) {
    case "Correct":
      return event.step;
    case "Wrong":
      return event.step;
    case "Ignored":
      return undefined;
  }
}

function summaryAfter(
  presses: readonly (readonly [number, number])[],
  steps: readonly (readonly [Step, number])[],
): Engine.Summary {
  return Engine.finish(strike(presses, startBoth(steps)));
}

describe("Play.Engine", () => {
  describe("when a required key is struck", () => {
    it("within the timing tolerance, marks it correct and in time", () => {
      expect(eventOf(1.05, 60, startBoth(twoSteps))).toEqual({
        kind: "Correct",
        step: 0,
        midi: 60,
        inTime: true,
      });
    });

    it("within the match window but outside the tolerance, marks it correct and not in time", () => {
      expect(eventOf(0.85, 60, startBoth(twoSteps))).toEqual({
        kind: "Correct",
        step: 0,
        midi: 60,
        inTime: false,
      });
    });

    it("within the windows of two steps, gives it to the nearer one", () => {
      const engine = startBoth([
        [step(0, 0, [note("RightHand", 60)]), 1.0],
        [step(1, 0.25, [note("RightHand", 60)]), 1.3],
      ]);
      expect(stepOf(eventOf(1.18, 60, engine))).toEqual(1);
    });

    it("nearer the preceding step, credits it to the step that requires it", () => {
      const engine = startBoth([
        [step(0, 0, [note("RightHand", 60)]), 1.0],
        [step(1, 0.25, [note("RightHand", 62)]), 1.3],
      ]);
      expect(stepOf(eventOf(1.12, 62, engine))).toEqual(1);
    });

    it("twice in one window, ignores the second strike", () => {
      const engine = strike([[1.0, 60]], startBoth(twoSteps));
      expect(eventOf(1.05, 60, engine)).toEqual({ kind: "Ignored" });
    });
  });

  describe("when a key no nearby step requires is struck", () => {
    it("marks it wrong at the step", () => {
      expect(eventOf(1.0, 61, startBoth(twoSteps))).toEqual({
        kind: "Wrong",
        step: 0,
        midi: 61,
      });
    });

    it("counts it once", () => {
      expect(summaryAfter([[1.0, 61]], twoSteps).wrongCount).toEqual(1);
    });

    it("twice in one window, counts it once", () => {
      expect(
        summaryAfter(
          [
            [1.0, 61],
            [1.1, 61],
          ],
          twoSteps,
        ).wrongCount,
      ).toEqual(1);
    });

    it("between the steps' windows, marks it wrong at no step", () => {
      expect(eventOf(1.25, 61, startBoth(twoSteps))).toEqual({
        kind: "Wrong",
        step: undefined,
        midi: 61,
      });
    });

    it("keeps the step's marks of the wrong key", () => {
      const engine = strike([[1.0, 61]], startBoth(twoSteps));
      expect(Engine.marks(0, engine).wrong).toEqual([61]);
    });
  });

  describe("when a key is struck during the count-in", () => {
    it("ignores it", () => {
      expect(eventOf(0.5, 61, startBoth(twoSteps))).toEqual({
        kind: "Ignored",
      });
    });

    it("does not count it as wrong", () => {
      expect(summaryAfter([[0.5, 61]], twoSteps).wrongCount).toEqual(0);
    });
  });

  describe("when a note is still sounding from an earlier step", () => {
    it("ignores a held note struck again", () => {
      const engine = startBoth([
        [
          step(0, 0, [lasting(0.5, "RightHand", 60), note("LeftHand", 48)]),
          1.0,
        ],
        [step(1, 0.25, [note("LeftHand", 50)]), 1.5],
      ]);
      expect(eventOf(1.5, 60, engine)).toEqual({ kind: "Ignored" });
    });

    it("ignores a tied note struck again", () => {
      const engine = startBoth([
        [step(0, 0, [note("RightHand", 60)]), 1.0],
        [step(1, 0.25, [tied("RightHand", 60), note("LeftHand", 50)]), 1.5],
      ]);
      expect(eventOf(1.5, 60, engine)).toEqual({ kind: "Ignored" });
    });

    it("does not require a tied note again", () => {
      expect(
        summaryAfter(
          [
            [1.0, 60],
            [1.5, 50],
          ],
          [
            [step(0, 0, [note("RightHand", 60)]), 1.0],
            [step(1, 0.25, [tied("RightHand", 60), note("LeftHand", 50)]), 1.5],
          ],
        ).notes,
      ).toEqual(1);
    });
  });

  describe("when the cursor passes a step", () => {
    it("reports the required keys that were not struck as missed", () => {
      expect(Engine.passed(1, startBoth(twoSteps))[1]).toEqual([
        { step: 0, midis: [60] },
      ]);
    });

    it("marks the missed notes on the step", () => {
      const passed = Engine.passed(1, startBoth(twoSteps))[0];
      expect(Engine.marks(0, passed).missed).toEqual([60]);
    });

    it("leaves open the window of an earlier step that has not yet closed", () => {
      const engine = startBoth([
        [step(0, 0, [note("RightHand", 60)]), 1.0],
        [step(1, 0.25, [note("RightHand", 62)]), 1.1],
      ]);
      expect(Engine.passed(1, engine)[1]).toEqual([]);
    });

    it("moves the current step", () => {
      const passed = Engine.passed(1, startBoth(twoSteps))[0];
      expect(Engine.currentStep(passed)?.index).toEqual(1);
    });

    it("past the last step, finishes", () => {
      const passed = Engine.passed(2, startBoth(twoSteps))[0];
      expect(Engine.isFinished(passed)).toEqual(true);
    });
  });

  describe("when finished", () => {
    it("counts the share of required notes played with the right pitch", () => {
      expect(
        summaryAfter(
          [
            [1.0, 60],
            [1.5, 61],
          ],
          twoSteps,
        ).notes,
      ).toBeCloseTo(0.5, 9);
    });

    it("counts the share of correct notes played in time", () => {
      expect(
        summaryAfter(
          [
            [1.0, 60],
            [1.65, 62],
          ],
          twoSteps,
        ).timing,
      ).toEqual(0.5);
    });

    it("has no timing score when no note was correct", () => {
      expect(summaryAfter([[1.0, 61]], twoSteps).timing).toEqual(undefined);
    });

    it("counts a step at which a wrong key was struck as kept in flow", () => {
      expect(
        summaryAfter(
          [
            [1.0, 61],
            [1.5, 62],
          ],
          twoSteps,
        ).flow,
      ).toBeCloseTo(1, 9);
    });

    it("counts a step at which nothing was struck as lost from flow", () => {
      expect(summaryAfter([[1.0, 60]], twoSteps).flow).toBeCloseTo(0.5, 9);
    });

    it("counts the steps at which any key was struck", () => {
      expect(summaryAfter([[1.0, 61]], twoSteps).stepsPlayed).toEqual(1);
    });

    it("leaves rests out of every score", () => {
      const summary = summaryAfter(
        [[1.0, 60]],
        [
          [step(0, 0, [note("RightHand", 60)]), 1.0],
          [rest(1, 0.25), 1.5],
        ],
      );
      expect([summary.notes, summary.timing, summary.flow]).toEqual([1, 1, 1]);
    });

    it("scores 1 on the notes and flow shares when there is nothing to count", () => {
      const summary = summaryAfter([], [[rest(0, 0), 1.0]]);
      expect([summary.notes, summary.flow]).toEqual([1, 1]);
    });

    it("lists every required note in step order with its outcome", () => {
      expect(
        summaryAfter(
          [
            [1.0, 64],
            [1.65, 62],
          ],
          [
            [step(0, 0, chord("RightHand", [60, 64])), 1.0],
            [step(1, 0.25, [note("RightHand", 62)]), 1.5],
          ],
        ).perNote,
      ).toEqual([
        {
          stepIndex: 0,
          midi: 60,
          hand: "RightHand",
          correct: false,
          inTime: false,
        },
        {
          stepIndex: 0,
          midi: 64,
          hand: "RightHand",
          correct: true,
          inTime: true,
        },
        {
          stepIndex: 1,
          midi: 62,
          hand: "RightHand",
          correct: true,
          inTime: false,
        },
      ]);
    });

    it("scores only the chosen hands' notes", () => {
      const engine = strike(
        [[1.0, 48]],
        Engine.start(config("LeftOnly"), [
          [step(0, 0, [note("RightHand", 60), note("LeftHand", 48)]), 1.0],
        ]),
      );
      expect(
        Engine.finish(engine).perNote.map((result) => result.midi),
      ).toEqual([48]);
    });
  });
});
