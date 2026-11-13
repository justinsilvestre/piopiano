import { idiv } from "#core/basics.ts";
import { utc } from "#core/time.ts";
import type { Day } from "#state/calendar.ts";
import * as Calendar from "#state/calendar.ts";
import {
  atDay,
  learn,
  onSection,
  perform,
} from "#state/progress/attemptFixtures.ts";
import type { PracticeDays as PracticeDaysRecord } from "#state/progress/practiceDays.ts";
import * as PracticeDays from "#state/progress/practiceDays.ts";
import type * as ScaleAttempt from "#state/scales/attempt.ts";
import * as ScaleAttemptFixtures from "#state/scales/attemptFixtures.ts";
import { scaleC } from "#state/scales/attemptFixtures.ts";
import type {
  ExerciseAttempt,
  Kind,
} from "#state/sightReading/exerciseAttempt.ts";

const dayMillis = 24 * 60 * 60 * 1000;

/** A sight-reading attempt of the given kind at noon UTC on the given day, counted from 1 January 1970. */
function exerciseOn(kind: Kind, dayCount: number): ExerciseAttempt {
  return {
    id: "e",
    exerciseId: "x",
    kind,
    notes: 1,
    timing: 1,
    flow: 1,
    patternResults: [],
    tempoBpm: 60,
    startedAt: dayCount * dayMillis + idiv(dayMillis, 2),
    durationMs: 1000,
  };
}

function scaleOn(dayCount: number): ScaleAttempt.Attempt {
  return ScaleAttemptFixtures.attempt(
    "Daily",
    scaleC,
    dayCount * dayMillis + idiv(dayMillis, 2),
    1,
  );
}

function day(number: number): Day {
  return Calendar.fromDayNumber(number);
}

function daysOf(numbers: readonly number[]): Set<string> {
  return new Set(numbers.map((number) => PracticeDays.dayId(day(number))));
}

function playedOn(numbers: readonly number[]): PracticeDaysRecord {
  return { sightReading: new Set(), playing: daysOf(numbers) };
}

describe("Progress.PracticeDays", () => {
  describe("sightReadingDays", () => {
    it("includes a day on which the daily goal was met", () => {
      expect(
        PracticeDays.sightReadingDays(utc, 2, [
          exerciseOn("Daily", 3),
          exerciseOn("Extra", 3),
        ]),
      ).toEqual(daysOf([3]));
    });

    it("leaves out a day on which the daily goal was not met", () => {
      expect(
        PracticeDays.sightReadingDays(utc, 2, [
          exerciseOn("Daily", 3),
          exerciseOn("Daily", 4),
        ]),
      ).toEqual(new Set());
    });

    it("leaves out placement attempts", () => {
      expect(
        PracticeDays.sightReadingDays(utc, 1, [exerciseOn("Placement", 3)]),
      ).toEqual(new Set());
    });

    it("treats a daily goal below 1 as 1", () => {
      expect(
        PracticeDays.sightReadingDays(utc, 0, [exerciseOn("LevelCheck", 3)]),
      ).toEqual(daysOf([3]));
    });
  });

  describe("playingDays", () => {
    it("includes the days of piece attempts in either mode and on any section", () => {
      expect(
        PracticeDays.playingDays(
          utc,
          [
            atDay(2, learn("a", 0.5)),
            atDay(5, onSection("s", perform("a", 0.5))),
          ],
          [],
        ),
      ).toEqual(daysOf([2, 5]));
    });

    it("includes the days of scale attempts", () => {
      expect(PracticeDays.playingDays(utc, [], [scaleOn(7)])).toEqual(
        daysOf([7]),
      );
    });
  });

  describe("kindsOn", () => {
    it("tells which kinds of practice happened on a day", () => {
      expect(
        PracticeDays.kindsOn(day(3), {
          sightReading: daysOf([3]),
          playing: new Set(),
        }),
      ).toEqual({ sightReading: true, playing: false });
    });
  });

  describe("hasAny", () => {
    it("is false before any practice", () => {
      expect(PracticeDays.hasAny(playedOn([]))).toEqual(false);
    });

    it("is true after a day of sight-reading", () => {
      expect(
        PracticeDays.hasAny({ sightReading: daysOf([3]), playing: new Set() }),
      ).toEqual(true);
    });
  });

  describe("streak", () => {
    it("counts consecutive days ending today", () => {
      expect(
        PracticeDays.streak(day(10), playedOn([7, 8, 9, 10])).current,
      ).toEqual(4);
    });

    it("counts consecutive days ending yesterday when today has no practice yet", () => {
      expect(PracticeDays.streak(day(10), playedOn([8, 9])).current).toEqual(2);
    });

    it("is broken by a day without practice before yesterday", () => {
      expect(PracticeDays.streak(day(10), playedOn([7, 8])).current).toEqual(0);
    });

    it("counts a day with either kind of practice", () => {
      expect(
        PracticeDays.streak(day(10), {
          sightReading: daysOf([9]),
          playing: daysOf([10]),
        }).current,
      ).toEqual(2);
    });

    it("gives the longest run ever as the best", () => {
      expect(
        PracticeDays.streak(day(10), playedOn([1, 2, 3, 5, 9, 10])).best,
      ).toEqual(3);
    });

    it("gives no best before any practice", () => {
      expect(PracticeDays.streak(day(10), playedOn([])).best).toEqual(0);
    });

    it("says whether today has practice", () => {
      expect(
        PracticeDays.streak(day(10), playedOn([9])).practicedToday,
      ).toEqual(false);
    });
  });
});
