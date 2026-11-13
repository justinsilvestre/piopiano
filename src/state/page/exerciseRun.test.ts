import { utc } from "#core/time.ts";
import { note, step } from "#state/fixtures.ts";
import * as Midi from "#state/midi.ts";
import * as ExerciseRun from "#state/page/exerciseRun.ts";
import * as PartFixtures from "#state/partFixtures.ts";
import type { Timing } from "#state/practice/engine.ts";
import type { Step } from "#state/score/step.ts";
import type { Session } from "#state/session.ts";
import * as Settings from "#state/settings.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import type { Role, Slot } from "#state/sightReading/select.ts";

/**
 * Quarter notes at 120 beats per minute in 4/4 in the right hand, as the extraction labels the single staff of a one-hand excerpt.
 * The count-in lasts two seconds, and the steps are due 2, 2.5, and 3 seconds after the playback origin.
 */
const excerptSteps: readonly Step[] = [
  step(0, 0, [note("RightHand", 48)]),
  step(1, 0.25, [note("RightHand", 50)]),
  step(2, 0.5, [note("RightHand", 52)]),
];

const now = 1000000;

const session: Session = {
  data: {
    pieces: [],
    builtInChoices: [],
    sections: [],
    attempts: [],
    exercises: [],
    exerciseAttempts: [],
    scaleAttempts: [],
    sightReading: undefined,
    scales: undefined,
    settings: Settings.default_,
  },
  midi: Midi.unavailable,
  now,
  zone: utc,
  heldKeys: [],
  assistantPassword: undefined,
  assistant: new Map(),
  deviceAnalyses: new Map(),
  builtIns: [],
  collections: [],
  shippedAnalysed: new Set(),
  builtInGrades: new Map(),
  deviceGrades: new Map(),
  builtInIndex: { kind: "NotRead" },
};

function slot(role: Role, adaptations: readonly Adaptation[]): Slot {
  return {
    role,
    source: { pieceId: "piece", composer: "composer", isBuiltIn: false },
    firstMeasure: 0,
    lastMeasure: 3,
    adaptations,
    level: 1,
    tempoBpm: 120,
    patternIds: ["not-in-the-excerpt"],
  };
}

function slotWithPatterns(patternIds: readonly string[]): Slot {
  return { ...slot({ kind: "WarmUp" }, []), patternIds };
}

/** A run for the given slot whose excerpt has been built and shown, after the keyboard was heard. */
function shown(
  role: Role,
  adaptations: readonly Adaptation[],
): ExerciseRun.Run {
  return shownWith(true, role, adaptations);
}

function shownWith(
  isKeyboardHeard: boolean,
  role: Role,
  adaptations: readonly Adaptation[],
): ExerciseRun.Run {
  return ExerciseRun.loaded(
    session,
    isKeyboardHeard,
    excerptSteps,
    ExerciseRun.built(
      "<score-partwise/>",
      ExerciseRun.fresh(now, "Daily", "exercise", slot(role, adaptations)),
    ),
  );
}

const warmUp: Role = { kind: "WarmUp" };

/** The wall-clock time of the playback origin, in milliseconds. */
const originMs = 10000;

/** A key struck the given number of seconds after the playback origin. */
function at(
  seconds: number,
  midi: number,
  run: ExerciseRun.Run,
): ExerciseRun.Run {
  const timing: Timing = {
    kind: "Timed",
    value: originMs + Math.round(seconds * 1000),
  };
  return ExerciseRun.strike(timing, midi, run);
}

/** The excerpt of a left-hand-only exercise, played with each note struck when due. */
function playedLeftHandOnly(): ExerciseRun.Run {
  const [begun] = ExerciseRun.begin(
    session,
    shown(warmUp, [{ kind: "OneHand", value: "LeftHand" }]),
  );
  let run = ExerciseRun.withOrigin(originMs, begun);
  run = at(2, 48, ExerciseRun.reach(0, run));
  run = at(2.5, 50, ExerciseRun.reach(1, run));
  return at(3, 52, ExerciseRun.reach(2, run));
}

/** The summary of a run once finished, or `undefined` when it was not playing. */
function finishedSummary(
  run: ExerciseRun.Run,
): { notes: number; correctMidis: number[] } | undefined {
  const phase = ExerciseRun.finish(now, run)?.[0].phase;
  if (phase?.kind !== "Finished") return undefined;
  return {
    notes: phase.summary.notes,
    correctMidis: phase.summary.perNote
      .filter((each) => each.correct)
      .map((each) => each.midi),
  };
}

describe("ExerciseRun", () => {
  describe("loaded", () => {
    it("goes on to the look phase once the excerpt is shown", () => {
      expect(shown(warmUp, []).phase.kind).toEqual("Looking");
    });

    it("first introduces the pattern of a stretch that is still coming up", () => {
      expect(shown({ kind: "Stretch", value: "time-3-4" }, []).phase).toEqual({
        kind: "Introducing",
        value: "time-3-4",
      });
    });

    it("works out the patterns from the excerpt's steps", () => {
      expect(shown(warmUp, []).exercise.patternIds).toEqual(
        Pattern.present(excerptSteps),
      );
    });

    it("keeps the key pattern the index gave the excerpt, whatever key its notes alone suggest", () => {
      const run = ExerciseRun.loaded(
        session,
        true,
        PartFixtures.inGMinor,
        ExerciseRun.built(
          "<score-partwise/>",
          ExerciseRun.fresh(
            now,
            "Daily",
            "exercise",
            slotWithPatterns(["key-c-major"]),
          ),
        ),
      );
      expect(
        run.exercise.patternIds.filter((id) => id.startsWith("key-")),
      ).toEqual(["key-c-major"]);
    });
  });

  describe("loaded before the keyboard is heard", () => {
    it("waits for a key before the look phase", () => {
      expect(shownWith(false, warmUp, []).phase.kind).toEqual("Checking");
    });
  });

  describe("checked", () => {
    it("starts the look phase, naming the key that was heard", () => {
      expect(
        ExerciseRun.checked(session, 60, shownWith(false, warmUp, [])).phase,
      ).toEqual({ kind: "Looking", startedAt: now, heard: 60 });
    });

    it("first introduces the pattern of a stretch that is still coming up", () => {
      const run = shownWith(false, { kind: "Stretch", value: "time-3-4" }, []);
      expect(ExerciseRun.checked(session, 60, run).phase).toEqual({
        kind: "Introducing",
        value: "time-3-4",
      });
    });

    it("leaves a run that was not waiting for a key alone", () => {
      const run = shown(warmUp, []);
      expect(ExerciseRun.checked(session, 60, run)).toEqual(run);
    });
  });

  describe("begin", () => {
    describe("for a left-hand-only excerpt played on time", () => {
      it("reports all notes correct", () => {
        expect(finishedSummary(playedLeftHandOnly())?.notes).toEqual(1);
      });

      it("scores every note of the excerpt", () => {
        expect(finishedSummary(playedLeftHandOnly())?.correctMidis).toEqual([
          48, 50, 52,
        ]);
      });
    });
  });

  describe("strike", () => {
    it("remembers the note struck while looking the excerpt over", () => {
      expect(
        ExerciseRun.heardWhileLooking(at(0, 60, shown(warmUp, []))),
      ).toEqual(60);
    });

    it("remembers only the last note struck while looking the excerpt over", () => {
      expect(
        ExerciseRun.heardWhileLooking(at(1, 62, at(0, 60, shown(warmUp, [])))),
      ).toEqual(62);
    });

    it("leaves the look phase's countdown alone", () => {
      expect(at(0, 60, shown(warmUp, [])).phase.kind).toEqual("Looking");
    });

    it("remembers nothing once playing", () => {
      const [playing] = ExerciseRun.begin(session, shown(warmUp, []));
      expect(ExerciseRun.heardWhileLooking(at(0, 60, playing))).toEqual(
        undefined,
      );
    });
  });

  describe("again", () => {
    it("forgets the note heard while looking the excerpt over", () => {
      const run = at(0, 60, shown(warmUp, []));
      expect(
        ExerciseRun.heardWhileLooking(
          ExerciseRun.again(now, run.exercise, run),
        ),
      ).toEqual(undefined);
    });

    it("keeps the steps of the shown excerpt", () => {
      const run = shown(warmUp, []);
      expect(ExerciseRun.again(now, run.exercise, run).steps).toEqual(
        excerptSteps,
      );
    });

    it("records the attempt as a repeat", () => {
      const run = shown(warmUp, []);
      expect(ExerciseRun.again(now, run.exercise, run).kind).toEqual("Repeat");
    });
  });
});
