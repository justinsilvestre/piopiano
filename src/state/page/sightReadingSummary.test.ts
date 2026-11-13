import { utc } from "#core/time.ts";
import type * as Calendar from "#state/calendar.ts";
import type { Piece } from "#state/library/piece.ts";
import { by, piece as pieceNamed } from "#state/library/pieceFixtures.ts";
import * as Summary from "#state/page/sightReadingSummary.ts";
import type { Exercise } from "#state/sightReading/exercise.ts";
import type {
  ExerciseAttempt,
  Kind,
} from "#state/sightReading/exerciseAttempt.ts";

const dayMillis = 24 * 60 * 60 * 1000;

/** 2026-11-08 at 09:00 UTC. */
const now = 1794128400 * 1000;

function exercise(id: string): Exercise {
  return {
    id,
    pieceId: "p",
    firstMeasure: 0,
    lastMeasure: 3,
    adaptations: [],
    level: 1,
    patternIds: [],
    tempoBpm: 80,
    musicXml: "",
    createdAt: 0,
  };
}

function withMeasures(count: number): Exercise {
  return {
    ...exercise("e"),
    musicXml: `<score-partwise><part id="P1">${'<measure number="1"/>'.repeat(count)}</part></score-partwise>`,
  };
}

/** A daily attempt at exercise "e", started the given number of days before `now`, with the given notes score. */
function attempt(kind: Kind, daysAgo: number, notes: number): ExerciseAttempt {
  return {
    id: String(daysAgo),
    exerciseId: "e",
    kind,
    notes,
    timing: 0.5,
    flow: 1,
    patternResults: [],
    tempoBpm: 80,
    startedAt: now - daysAgo * dayMillis,
    durationMs: 1000,
  };
}

function untimed(base: ExerciseAttempt): ExerciseAttempt {
  return { ...base, timing: undefined };
}

/** The days of a calendar that have exercises, each with its count. */
function doneCounts(
  weeks: readonly (readonly Summary.Day[])[],
): [Calendar.Day, number][] {
  return weeks
    .flat()
    .filter((each) => each.done > 0)
    .map((each) => [each.day, each.done]);
}

/** The piece that the exercises come from. */
const piece: Piece = { ...by("Clementi", pieceNamed("Sonatina")), id: "p" };

const today: Calendar.Day = [2026, 11, 8];

describe("SightReadingSummary", () => {
  describe("sourceText", () => {
    it("names the written measures of an excerpt that keeps all of them", () => {
      expect(Summary.sourceText([], withMeasures(4))).toEqual(
        "Deleted piece, measures 1–4",
      );
    });

    it("starts after a dropped pickup of rests", () => {
      expect(Summary.sourceText([], withMeasures(3))).toEqual(
        "Deleted piece, measures 2–4",
      );
    });

    it("names the written measures when the excerpt has no music", () => {
      expect(Summary.sourceText([], exercise("e"))).toEqual(
        "Deleted piece, measures 1–4",
      );
    });
  });

  describe("calendar", () => {
    it("has five weeks", () => {
      expect(Summary.calendar(utc, now, []).length).toEqual(5);
    });

    it("starts each week on a Monday", () => {
      expect(
        Summary.calendar(utc, now, []).map((week) => week[0]?.day),
      ).toEqual([
        [2026, 10, 5],
        [2026, 10, 12],
        [2026, 10, 19],
        [2026, 10, 26],
        [2026, 11, 2],
      ]);
    });

    it("ends with the Sunday of the week that contains today", () => {
      expect(Summary.calendar(utc, now, []).flat().at(-1)?.day).toEqual([
        2026, 11, 8,
      ]);
    });

    it("counts the exercises of each day that count towards the daily goal", () => {
      expect(
        doneCounts(
          Summary.calendar(utc, now, [
            attempt("Daily", 0, 1),
            attempt("Extra", 0, 1),
            attempt("Daily", 2, 1),
          ]),
        ),
      ).toEqual([
        [[2026, 11, 6], 1],
        [[2026, 11, 8], 2],
      ]);
    });

    it("does not count repeats", () => {
      expect(
        doneCounts(Summary.calendar(utc, now, [attempt("Repeat", 0, 1)])),
      ).toEqual([]);
    });
  });

  describe("dayMark", () => {
    it("marks a day that reached the daily goal as a completed set", () => {
      expect(
        Summary.dayMark(today, 3, { day: [2026, 11, 6], done: 3 }),
      ).toEqual("SetCompleted");
    });

    it("marks a day with fewer exercises than the daily goal as a started set", () => {
      expect(
        Summary.dayMark(today, 3, { day: [2026, 11, 6], done: 2 }),
      ).toEqual("SetStarted");
    });

    it("marks a day without exercises as having none", () => {
      expect(
        Summary.dayMark(today, 3, { day: [2026, 11, 6], done: 0 }),
      ).toEqual("NoExercises");
    });

    it("marks a day after today as upcoming", () => {
      expect(
        Summary.dayMark([2026, 11, 5], 3, { day: [2026, 11, 6], done: 0 }),
      ).toEqual("Upcoming");
    });
  });

  describe("sourceParts", () => {
    it("gives the piece's title and composer apart from the measures", () => {
      expect(Summary.sourceParts([piece], exercise("e"))).toEqual({
        title: "Sonatina",
        composer: "Clementi",
        measures: "measures 1–4",
      });
    });

    it("names a piece that is no longer in the library as deleted", () => {
      expect(Summary.sourceParts([], exercise("e"))).toEqual({
        title: "Deleted piece",
        composer: "",
        measures: "measures 1–4",
      });
    });
  });

  describe("meanScores", () => {
    it("averages each score over the attempts", () => {
      expect(
        Summary.meanScores([attempt("Daily", 0, 1), attempt("Daily", 0, 0.5)]),
      ).toEqual({ notes: 0.75, timing: 0.5, flow: 1 });
    });

    it("leaves attempts without a timing score out of the mean timing", () => {
      expect(
        Summary.meanScores([
          attempt("Daily", 0, 1),
          untimed(attempt("Daily", 0, 0)),
        ])?.timing,
      ).toEqual(0.5);
    });

    it("gives no mean timing when no attempt has a timing score", () => {
      expect(
        Summary.meanScores([untimed(attempt("Daily", 0, 0))])?.timing,
      ).toEqual(undefined);
    });

    it("gives nothing for no attempts", () => {
      expect(Summary.meanScores([])).toEqual(undefined);
    });
  });

  describe("recentEntries", () => {
    it("lists the most recent attempt first", () => {
      expect(
        Summary.recentEntries(
          [exercise("e")],
          [attempt("Daily", 3, 1), attempt("Daily", 1, 1)],
        ).map((entry) => entry.attempt.id),
      ).toEqual(["1", "3"]);
    });

    it("leaves out attempts whose exercise is missing", () => {
      expect(
        Summary.recentEntries([exercise("other")], [attempt("Daily", 0, 1)]),
      ).toEqual([]);
    });

    it("keeps at most twenty", () => {
      expect(
        Summary.recentEntries(
          [exercise("e")],
          Array.from({ length: 25 }, (_, day) => attempt("Daily", day, 1)),
        ).length,
      ).toEqual(20);
    });
  });

  describe("adaptationText", () => {
    it("names the source key of a transposition up a whole step to D major", () => {
      expect(
        Summary.adaptationText(["key-d-major"], {
          kind: "Transposed",
          semitones: 2,
          targetFifths: 2,
        }),
      ).toEqual("transposed from C major");
    });

    it("names the source key of a transposition down a fourth to F major", () => {
      expect(
        Summary.adaptationText(["key-f-major"], {
          kind: "Transposed",
          semitones: -5,
          targetFifths: -1,
        }),
      ).toEqual("transposed from B♭ major");
    });

    it("names a minor source key when the exercise is in a minor key", () => {
      expect(
        Summary.adaptationText(["quarter-notes", "key-d-minor"], {
          kind: "Transposed",
          semitones: 2,
          targetFifths: -1,
        }),
      ).toEqual("transposed from C minor");
    });

    it("names the major source key when the exercise has no key pattern", () => {
      expect(
        Summary.adaptationText(["quarter-notes"], {
          kind: "Transposed",
          semitones: 2,
          targetFifths: -1,
        }),
      ).toEqual("transposed from E♭ major");
    });

    it("describes one hand only", () => {
      expect(
        Summary.adaptationText([], { kind: "OneHand", value: "RightHand" }),
      ).toEqual("right hand only");
    });

    it("describes an octave shift down", () => {
      expect(
        Summary.adaptationText([], {
          kind: "OctaveShift",
          hand: "LeftHand",
          octaves: -1,
        }),
      ).toEqual("left hand moved down an octave");
    });

    it("describes a shift of two octaves up", () => {
      expect(
        Summary.adaptationText([], {
          kind: "OctaveShift",
          hand: "RightHand",
          octaves: 2,
        }),
      ).toEqual("right hand moved up 2 octaves");
    });
  });

  describe("outcomesSentence", () => {
    it("says when the pattern has not been met", () => {
      expect(Summary.outcomesSentence([])).toEqual(
        "You have not met this pattern in an exercise yet.",
      );
    });

    it("gives the average share of several exercises", () => {
      expect(Summary.outcomesSentence([1, 0.8])).toEqual(
        "In your last 2 exercises with this pattern, you played 90% of its notes right on average.",
      );
    });
  });

  describe("chipOf", () => {
    it("shows a pattern still coming up that too few excerpts contain as not available yet", () => {
      expect(Summary.chipOf(false, "ComingUp")).toEqual({
        kind: "NotAvailableYet",
      });
    });

    it("shows a pattern still coming up that enough excerpts contain as coming up", () => {
      expect(Summary.chipOf(true, "ComingUp")).toEqual({
        kind: "ShowsStanding",
        value: "ComingUp",
      });
    });

    it("shows the standing of a pattern already met, however few excerpts contain it", () => {
      expect(Summary.chipOf(false, "BeingWorkedOn")).toEqual({
        kind: "ShowsStanding",
        value: "BeingWorkedOn",
      });
    });
  });
});
