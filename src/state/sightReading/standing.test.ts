import type { Zone } from "#core/time.ts";
import { utc } from "#core/time.ts";
import type { Exercise } from "#state/sightReading/exercise.ts";
import type {
  ExerciseAttempt,
  Kind,
} from "#state/sightReading/exerciseAttempt.ts";
import * as Standing from "#state/sightReading/standing.ts";

const exercise = {
  id: "e",
  pieceId: "p",
  firstMeasure: 0,
  lastMeasure: 3,
  adaptations: [],
  level: 1,
  patternIds: [],
  tempoBpm: 80,
  musicXml: "",
  createdAt: 0,
} satisfies Exercise;

/** An attempt at minute `minute` in which ten notes of each given pattern were played and the given share of them was right. */
function attempt(
  kind: Kind,
  minute: number,
  shares: readonly (readonly [string, number])[],
): ExerciseAttempt {
  return {
    id: String(minute),
    exerciseId: "e",
    kind,
    notes: 1,
    timing: 1,
    flow: 1,
    patternResults: shares.map(([patternId, share]) => ({
      patternId,
      correct: Math.round(share * 10),
      total: 10,
      signatureNotes: undefined,
    })),
    tempoBpm: 80,
    startedAt: minute * 60000,
    durationMs: 1000,
  };
}

/** Daily attempts on pattern "a" with the given shares, oldest first. */
function history(shares: readonly number[]): ExerciseAttempt[] {
  return shares.map((share, index) => attempt("Daily", index, [["a", share]]));
}

function scored(
  notes: number,
  timing: number,
  results: readonly (readonly [string, number, number])[],
): ExerciseAttempt {
  return {
    ...attempt("LevelCheck", 0, []),
    notes,
    timing,
    patternResults: results.map(([patternId, correct, total]) => ({
      patternId,
      correct,
      total,
      signatureNotes: undefined,
    })),
  };
}

/** A daily attempt at the given minute with a result for G major: the notes right of all its notes, and of its F sharps. */
function inGMajor(
  minute: number,
  [correct, total]: readonly [number, number],
  [sharpsCorrect, sharps]: readonly [number, number],
): ExerciseAttempt {
  return {
    ...attempt("LevelCheck", minute, []),
    patternResults: [
      {
        patternId: "key-g-major",
        correct,
        total,
        signatureNotes: { correct: sharpsCorrect, total: sharps },
      },
    ],
  };
}

/** A level check attempt with the given notes score and no timing score. */
function untimed(notes: number): ExerciseAttempt {
  return { ...attempt("LevelCheck", 0, []), notes, timing: undefined };
}

function hours(count: number): number {
  return Math.round(count * 60);
}

/** A daily attempt at the given hour after the epoch, in minutes as `attempt` expects. */
function dailyAt(hour: number): ExerciseAttempt {
  return attempt("Daily", hours(hour), []);
}

function atHour(hour: number): number {
  return hours(hour) * 60000;
}

const twoHoursEast = { offsetMinutes: 120 } satisfies Zone;

describe("Standing", () => {
  describe("standing", () => {
    it("is coming up for a pattern seen once", () => {
      expect(Standing.standing("a", [exercise], history([1]))).toEqual(
        "ComingUp",
      );
    });

    it("is read well with three good shares out of five and a good latest one", () => {
      expect(
        Standing.standing("a", [exercise], history([0.5, 1, 0.5, 0.9, 1])),
      ).toEqual("ReadWell");
    });

    it("is being worked on when the latest share is poor", () => {
      expect(
        Standing.standing("a", [exercise], history([1, 1, 1, 1, 0.5])),
      ).toEqual("BeingWorkedOn");
    });

    it("is being worked on with only two good shares among the last five", () => {
      expect(
        Standing.standing("a", [exercise], history([1, 0.5, 0.5, 0.5, 1, 1])),
      ).toEqual("BeingWorkedOn");
    });

    it("ignores repeats and stretches", () => {
      expect(
        Standing.standing(
          "a",
          [exercise],
          [
            attempt("Repeat", 0, [["a", 1]]),
            attempt("Stretch", 1, [["a", 1]]),
            ...history([1]),
          ],
        ),
      ).toEqual("ComingUp");
    });

    it("counts placement attempts", () => {
      expect(
        Standing.standing(
          "a",
          [exercise],
          [attempt("Placement", 0, [["a", 1]]), ...history([1])],
        ),
      ).toEqual("BeingWorkedOn");
    });

    it("ignores attempts in which the pattern has no notes", () => {
      expect(
        Standing.standing(
          "a",
          [exercise],
          [scored(1, 1, [["a", 0, 0]]), ...history([1])],
        ),
      ).toEqual("ComingUp");
    });
  });

  describe("standings", () => {
    it("pairs each pattern with its standing", () => {
      expect(
        Standing.standings(["a", "b"], [exercise], history([0.5, 0.5])),
      ).toEqual([
        ["a", "BeingWorkedOn"],
        ["b", "ComingUp"],
      ]);
    });
  });

  describe("nextToIntroduce", () => {
    it("is the first pattern coming up while fewer than two are being worked on", () => {
      expect(
        Standing.nextToIntroduce(
          ["a", "b", "c"],
          [exercise],
          history([0.5, 0.5]),
        ),
      ).toEqual("b");
    });

    it("is nothing while two patterns are being worked on", () => {
      expect(
        Standing.nextToIntroduce(
          ["a", "b", "c"],
          [exercise],
          [
            attempt("Daily", 0, [
              ["a", 0.5],
              ["b", 0.5],
            ]),
            attempt("Daily", 1, [
              ["a", 0.5],
              ["b", 0.5],
            ]),
          ],
        ),
      ).toEqual(undefined);
    });
  });

  describe("isLevelCheckUnlocked", () => {
    it("is true when every pattern is read well", () => {
      expect(
        Standing.isLevelCheckUnlocked(["a"], [exercise], history([1, 1, 1])),
      ).toEqual(true);
    });

    it("is false when a pattern is not yet read well", () => {
      expect(
        Standing.isLevelCheckUnlocked(
          ["a", "b"],
          [exercise],
          history([1, 1, 1]),
        ),
      ).toEqual(false);
    });

    it("is false for a level without patterns", () => {
      expect(Standing.isLevelCheckUnlocked([], [exercise], [])).toEqual(false);
    });
  });

  describe("levelCheckVerdict", () => {
    it("passes at 85 percent notes and timing on average", () => {
      expect(
        Standing.levelCheckVerdict([scored(0.8, 0.9, []), scored(0.9, 0.8, [])])
          .passed,
      ).toEqual(true);
    });

    it("leaves attempts without a timing score out of the mean timing", () => {
      expect(
        Standing.levelCheckVerdict([scored(0.9, 0.9, []), untimed(0.85)])
          .passed,
      ).toEqual(true);
    });

    it("fails when no attempt has a timing score", () => {
      expect(Standing.levelCheckVerdict([untimed(1)]).passed).toEqual(false);
    });

    it("fails when the mean timing is below 85 percent", () => {
      expect(
        Standing.levelCheckVerdict([scored(1, 0.8, []), scored(1, 0.85, [])])
          .passed,
      ).toEqual(false);
    });

    it("lists the patterns whose summed share fell short, sorted", () => {
      expect(
        Standing.levelCheckVerdict([
          scored(1, 1, [
            ["z", 8, 10],
            ["a", 10, 10],
            ["m", 1, 2],
          ]),
          scored(1, 1, [
            ["z", 8, 10],
            ["a", 7, 10],
          ]),
        ]).fellShort,
      ).toEqual(["m", "z"]);
    });
  });

  describe("levelCheckVerdict, for a key", () => {
    it("counts the notes its signature alters for half of its summed share", () => {
      expect(
        Standing.levelCheckVerdict([
          inGMajor(0, [10, 10], [1, 1]),
          inGMajor(1, [9, 10], [0, 1]),
        ]).fellShort,
      ).toEqual(["key-g-major"]);
    });
  });

  describe("countedAttempts", () => {
    it("leaves out attempts whose exercise is unknown", () => {
      expect(Standing.countedAttempts([], history([1]))).toEqual([]);
    });
  });

  describe("doneToday", () => {
    it("uses the day boundary of the given zone", () => {
      expect(
        Standing.doneToday(twoHoursEast, atHour(36), [dailyAt(23)]).length,
      ).toEqual(1);
    });

    it("leaves out attempts from the previous local day", () => {
      expect(
        Standing.doneToday(twoHoursEast, atHour(36), [dailyAt(21)]).length,
      ).toEqual(0);
    });

    it("leaves out placement attempts", () => {
      expect(
        Standing.doneToday(utc, atHour(36), [
          attempt("Placement", hours(30), []),
        ]).length,
      ).toEqual(0);
    });

    it("includes level-check attempts", () => {
      expect(
        Standing.doneToday(utc, atHour(36), [
          attempt("LevelCheck", hours(30), []),
        ]).length,
      ).toEqual(1);
    });

    it("includes the stretch exercise that ends a daily set", () => {
      expect(
        Standing.doneToday(utc, atHour(36), [
          ...[30, 31, 32, 33].map((hour) => attempt("Daily", hours(hour), [])),
          attempt("Stretch", hours(34), []),
        ]).length,
      ).toEqual(5);
    });

    it("leaves out repeats", () => {
      expect(
        Standing.doneToday(utc, atHour(36), [attempt("Repeat", hours(30), [])])
          .length,
      ).toEqual(0);
    });
  });

  describe("recentOutcomes", () => {
    it("counts the notes a key signature alters for half of the key's share", () => {
      expect(
        Standing.recentOutcomes(
          "key-g-major",
          1,
          [exercise],
          [inGMajor(0, [29, 30], [0, 1])],
        )[0]?.share,
      ).toEqual(0.5);
    });

    it("gives the last attempts' shares, most recent first", () => {
      expect(
        Standing.recentOutcomes(
          "a",
          2,
          [exercise],
          history([0.1, 0.2, 0.3]),
        ).map((outcome) => outcome.share),
      ).toEqual([0.3, 0.2]);
    });
  });
});
