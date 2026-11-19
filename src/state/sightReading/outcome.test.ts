import { note, step, valued } from "#state/fixtures.ts";
import type { NoteResult } from "#state/play/engine.ts";
import type { Step } from "#state/score/step.ts";
import type { ExerciseAttempt } from "#state/sightReading/exerciseAttempt.ts";
import * as Outcome from "#state/sightReading/outcome.ts";
import * as SightReading from "#state/sightReading.ts";

/** Two half notes and two quarter notes in the right hand. */
const steps = [
  step(10, 0, [valued("Half", 0, "RightHand", 60)]),
  step(11, 0.5, [valued("Half", 0, "RightHand", 62)]),
  step(12, 1, [note("RightHand", 64)]),
  step(13, 1.25, [note("RightHand", 65)]),
] satisfies Step[];

/** Per-note results by position among the steps: the first half note right, the second wrong, both quarter notes right. */
const perNote = [
  { stepIndex: 0, midi: 60, hand: "RightHand", correct: true, inTime: true },
  { stepIndex: 1, midi: 62, hand: "RightHand", correct: false, inTime: false },
  { stepIndex: 2, midi: 64, hand: "RightHand", correct: true, inTime: true },
  { stepIndex: 3, midi: 65, hand: "RightHand", correct: true, inTime: true },
] satisfies NoteResult[];

/** The scale of G major, rising in quarter notes from G to G in the right hand, written with one sharp. */
const gMajorScale = [67, 69, 71, 72, 74, 76, 78, 79].map((midi, index) => ({
  ...step(index, index * 0.25, [note("RightHand", midi)]),
  keySignature: { fifths: 1, mode: undefined },
})) satisfies Step[];

/** Per-note results for the scale of G major: every note right but the F sharp. */
const gMajorPerNote = gMajorScale.map(
  (each, index): NoteResult => ({
    stepIndex: index,
    midi: each.notes[0]?.midi ?? 0,
    hand: "RightHand",
    correct: index !== 6,
    inTime: true,
  }),
);

function checkAttempt(score: number): ExerciseAttempt {
  return {
    id: "a",
    exerciseId: "e",
    kind: "LevelCheck",
    notes: score,
    timing: score,
    flow: 1,
    patternResults: [],
    tempoBpm: 60,
    startedAt: 0,
    durationMs: 1000,
  };
}

function checkAttempts(score: number): ExerciseAttempt[] {
  return [checkAttempt(score), checkAttempt(score), checkAttempt(score)];
}

describe("Outcome", () => {
  describe("patternResults", () => {
    it("counts the right notes of a pattern among the notes it covers", () => {
      expect(Outcome.patternResults(steps, ["half-notes"], perNote)).toEqual([
        { patternId: "half-notes", correct: 1, total: 2 },
      ]);
    });

    it("matches results to steps by position when step indexes do not start at 0", () => {
      expect(Outcome.patternResults(steps, ["quarter-notes"], perNote)).toEqual(
        [{ patternId: "quarter-notes", correct: 2, total: 2 }],
      );
    });

    it("counts the right notes of a key's signature apart from the others", () => {
      expect(
        Outcome.patternResults(gMajorScale, ["key-g-major"], gMajorPerNote),
      ).toEqual([
        {
          patternId: "key-g-major",
          correct: 7,
          total: 8,
          signatureNotes: { correct: 0, total: 1 },
        },
      ]);
    });

    it("leaves out patterns that cover no scored note", () => {
      expect(Outcome.patternResults(steps, ["eighth-notes"], perNote)).toEqual(
        [],
      );
    });
  });

  describe("attemptKind", () => {
    it("records a daily set's focus exercise as daily", () => {
      expect(
        Outcome.attemptKind(
          { kind: "DailySet" },
          { kind: "Focus", value: "half-notes" },
        ),
      ).toEqual("Daily");
    });

    it("records a daily set's stretch exercise as a stretch", () => {
      expect(
        Outcome.attemptKind(
          { kind: "DailySet" },
          { kind: "Stretch", value: "ties" },
        ),
      ).toEqual("Stretch");
    });

    it("records an extra exercise as extra", () => {
      expect(
        Outcome.attemptKind({ kind: "ExtraExercise" }, { kind: "Mixed" }),
      ).toEqual("Extra");
    });

    it("records practice of one pattern as extra", () => {
      expect(
        Outcome.attemptKind(
          { kind: "PatternPractice", value: "ties" },
          { kind: "Mixed" },
        ),
      ).toEqual("Extra");
    });

    it("records a level check exercise as a level check", () => {
      expect(
        Outcome.attemptKind({ kind: "LevelCheck" }, { kind: "Check" }),
      ).toEqual("LevelCheck");
    });

    it("records a placement exercise as a placement", () => {
      expect(
        Outcome.attemptKind({ kind: "Placement" }, { kind: "Check" }),
      ).toEqual("Placement");
    });
  });

  describe("afterPlacement", () => {
    it("sets the level", () => {
      expect(Outcome.afterPlacement(5, 4, SightReading.default_).level).toEqual(
        4,
      );
    });

    it("records when the level was set", () => {
      expect(
        Outcome.afterPlacement(5, 4, SightReading.default_).levelSetAt,
      ).toEqual(5);
    });
  });

  describe("afterLevelCheck", () => {
    describe("when the check passes", () => {
      it("raises the level by one", () => {
        expect(
          Outcome.afterLevelCheck(5, SightReading.default_, checkAttempts(0.9))
            .raised?.level,
        ).toEqual(1);
      });

      it("records when the level was set", () => {
        expect(
          Outcome.afterLevelCheck(5, SightReading.default_, checkAttempts(0.9))
            .raised?.levelSetAt,
        ).toEqual(5);
      });

      it("never raises the level above the last", () => {
        const atTop = {
          level: 8,
          levelSetAt: 0,
          dailyGoal: 5,
          tempoPreference: "Relaxed",
          sources: "OwnPieces",
          playOtherHand: true,
        } satisfies SightReading.SightReading;
        expect(
          Outcome.afterLevelCheck(5, atTop, checkAttempts(0.9)).raised?.level,
        ).toEqual(8);
      });
    });

    it("when the check fails, keeps the level", () => {
      expect(
        Outcome.afterLevelCheck(5, SightReading.default_, checkAttempts(0.5))
          .raised,
      ).toEqual(undefined);
    });
  });
});
