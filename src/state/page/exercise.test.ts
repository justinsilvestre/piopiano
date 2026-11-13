import * as Random from "#core/random.ts";
import { actions } from "#state/app/appAction.ts";
import { note, step } from "#state/fixtures.ts";
import * as Exercise from "#state/page/exercise.ts";
import * as ExerciseRun from "#state/page/exerciseRun.ts";
import { sessionWith } from "#state/page/scalesExerciseFixtures.ts";
import type { Timing } from "#state/practice/engine.ts";
import * as Level from "#state/sightReading/level.ts";
import type { Slot } from "#state/sightReading/select.ts";

const session = sessionWith(undefined);

const timing: Timing = { kind: "Timed", value: session.now };

const excerptSteps = [step(0, 0, [note("RightHand", 60)])];

const warmUp: Slot = {
  role: { kind: "WarmUp" },
  source: { pieceId: "piece", composer: "composer", isBuiltIn: false },
  firstMeasure: 0,
  lastMeasure: 3,
  adaptations: [],
  level: 1,
  tempoBpm: 120,
  patternIds: [],
};

/** The screen with an exercise whose notation is being drawn. */
function rendering(isKeyboardHeard: boolean): Exercise.Model {
  return {
    request: { kind: "DailySet" },
    run: ExerciseRun.built(
      "<score-partwise/>",
      ExerciseRun.fresh(session.now, "Daily", "exercise", warmUp),
    ),
    upcoming: [],
    position: 1,
    total: 1,
    notice: undefined,
    checkAttempts: [],
    verdict: undefined,
    countdownOff: false,
    isKeyboardHeard,
    seed: Random.initialSeed(0),
    placementLevel: Level.first,
    placedAt: undefined,
  };
}

function loaded(isKeyboardHeard: boolean): Exercise.Model {
  const [model] = Exercise.update(
    session,
    actions.exerciseScoreLoaded(excerptSteps),
    rendering(isKeyboardHeard),
  );
  return model;
}

function struck(midi: number, model: Exercise.Model): Exercise.Model {
  const [next] = Exercise.onNoteOn(session, timing, midi, model);
  return next;
}

describe("Exercise", () => {
  describe("when the score of the first exercise is loaded", () => {
    it("waits for a key before the look phase", () => {
      expect(loaded(false).run?.phase.kind).toEqual("Checking");
    });
  });

  describe("when the score of a later exercise is loaded", () => {
    it("goes straight on to the look phase", () => {
      expect(loaded(true).run?.phase.kind).toEqual("Looking");
    });
  });

  describe("onNoteOn", () => {
    it("remembers that the keyboard has been heard", () => {
      expect(struck(60, rendering(false)).isKeyboardHeard).toEqual(true);
    });

    it("starts the look phase of an exercise waiting for a key", () => {
      expect(struck(62, loaded(false)).run?.phase).toEqual({
        kind: "Looking",
        startedAt: session.now,
        heard: 62,
      });
    });
  });
});
