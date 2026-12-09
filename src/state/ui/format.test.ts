import * as Time from "#core/time.ts";
import * as Calendar from "#state/calendar.ts";
import * as Format from "#state/ui/format.ts";

/** A moment in UTC, from the year, month, day, and hour. */
function at(year: number, month: number, day: number, hour: number): number {
  return (Calendar.dayNumber([year, month, day]) * 24 + hour) * 3600000;
}

describe("Ui.Format", () => {
  describe("percentOrDash", () => {
    it("rounds a share to a whole percentage", () => {
      expect(Format.percentOrDash(0.756)).toEqual("76%");
    });

    it("gives an en dash when there is no share", () => {
      expect(Format.percentOrDash(undefined)).toEqual("–");
    });
  });

  describe("quantity", () => {
    it("uses the singular for one", () => {
      expect(Format.quantity(1, "piece", "pieces")).toEqual("1 piece");
    });

    it("uses the plural for several", () => {
      expect(Format.quantity(3, "piece", "pieces")).toEqual("3 pieces");
    });

    it("uses the plural for none", () => {
      expect(Format.quantity(0, "piece", "pieces")).toEqual("0 pieces");
    });
  });

  describe("shortDay", () => {
    it("says Today for a moment earlier the same day", () => {
      expect(
        Format.shortDay(Time.utc, at(2026, 11, 12, 18), at(2026, 11, 12, 8)),
      ).toEqual("Today");
    });

    it("says Yesterday for a moment the day before", () => {
      expect(
        Format.shortDay(Time.utc, at(2026, 11, 12, 1), at(2026, 11, 11, 23)),
      ).toEqual("Yesterday");
    });

    it("gives the month and day for an earlier day this year", () => {
      expect(
        Format.shortDay(Time.utc, at(2026, 11, 12, 8), at(2026, 11, 3, 8)),
      ).toEqual("Nov 3");
    });

    it("adds the year for a day in another year", () => {
      expect(
        Format.shortDay(Time.utc, at(2026, 1, 2, 8), at(2025, 12, 30, 8)),
      ).toEqual("Dec 30, 2025");
    });
  });

  describe("dateAndTime", () => {
    it("gives the date and the time of day in 24-hour form", () => {
      expect(
        Format.dateAndTime(Time.utc, at(2026, 12, 8, 7) + 5 * 60000),
      ).toEqual("2026-12-08 07:05");
    });

    it("gives the time of day in the given zone", () => {
      expect(
        Format.dateAndTime({ offsetMinutes: 90 }, at(2026, 12, 8, 23)),
      ).toEqual("2026-12-09 00:30");
    });
  });

  describe("dateAndTimeWithSeconds", () => {
    it("gives the date and the time of day to the second", () => {
      expect(
        Format.dateAndTimeWithSeconds(
          Time.utc,
          at(2026, 12, 8, 7) + 5 * 60000 + 9000,
        ),
      ).toEqual("2026-12-08 07:05:09");
    });
  });

  describe("calendarDay", () => {
    it("gives the weekday, month, day, and year", () => {
      expect(Format.calendarDay([2026, 11, 9])).toEqual("Mon, Nov 9, 2026");
    });

    it("names a Sunday correctly", () => {
      expect(Format.calendarDay([2026, 11, 15])).toEqual("Sun, Nov 15, 2026");
    });
  });

  describe("practiceTime", () => {
    it("says under a minute for a few seconds", () => {
      expect(Format.practiceTime(40000)).toEqual("< 1 min");
    });

    it("gives whole minutes under an hour", () => {
      expect(Format.practiceTime(50 * 60000 + 30000)).toEqual("50 min");
    });

    it("gives hours and padded minutes from an hour on", () => {
      expect(Format.practiceTime(100 * 60000)).toEqual("1 h 40");
    });

    it("pads minutes under ten", () => {
      expect(Format.practiceTime(125 * 60000)).toEqual("2 h 05");
    });
  });

  describe("monthName", () => {
    it("abbreviates December", () => {
      expect(Format.monthName(12)).toEqual("Dec");
    });
  });

  describe("joinWithAnd", () => {
    it("joins two items with and", () => {
      expect(Format.joinWithAnd(["5", "12"])).toEqual("5 and 12");
    });

    it("joins three items with commas and a final and", () => {
      expect(Format.joinWithAnd(["5", "12", "13"])).toEqual("5, 12, and 13");
    });
  });
});
