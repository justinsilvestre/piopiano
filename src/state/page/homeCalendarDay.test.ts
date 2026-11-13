import type { Day } from "#state/calendar.ts";
import * as CalendarDay from "#state/page/homeCalendarDay.ts";
import { dayId } from "#state/progress/practiceDays.ts";

const day = [2026, 11, 9] as const satisfies Day;

const none = new Set<string>();
const onDay = new Set([dayId(day)]);

describe("Page.HomeCalendarDay", () => {
  describe("kindOf", () => {
    it("is no practice on a day with none", () => {
      expect(
        CalendarDay.kindOf(day, { sightReading: none, playing: none }),
      ).toEqual("NoPractice");
    });

    it("is sight-reading only when only sight-reading counted", () => {
      expect(
        CalendarDay.kindOf(day, { sightReading: onDay, playing: none }),
      ).toEqual("SightReadingOnly");
    });

    it("is playing only when only pieces or scales were played", () => {
      expect(
        CalendarDay.kindOf(day, { sightReading: none, playing: onDay }),
      ).toEqual("PlayingOnly");
    });

    it("is both when both kinds counted", () => {
      expect(
        CalendarDay.kindOf(day, { sightReading: onDay, playing: onDay }),
      ).toEqual("Both");
    });
  });

  describe("description", () => {
    it("gives the date and no practice", () => {
      expect(CalendarDay.description(day, "NoPractice")).toEqual(
        "Mon, Nov 9, 2026: no practice",
      );
    });

    it("names sight-reading", () => {
      expect(CalendarDay.description(day, "SightReadingOnly")).toEqual(
        "Mon, Nov 9, 2026: sight-reading",
      );
    });

    it("names pieces or scales", () => {
      expect(CalendarDay.description(day, "PlayingOnly")).toEqual(
        "Mon, Nov 9, 2026: pieces or scales",
      );
    });

    it("names both kinds", () => {
      expect(CalendarDay.description(day, "Both")).toEqual(
        "Mon, Nov 9, 2026: sight-reading, and pieces or scales",
      );
    });
  });
});
