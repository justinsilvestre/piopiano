import * as Calendar from "#state/calendar.ts";

describe("Calendar", () => {
  describe("dayNumber", () => {
    it("numbers 1 January 1970 as 0", () => {
      expect(Calendar.dayNumber([1970, 1, 1])).toEqual(0);
    });

    it("follows the last day of February in a leap year with the first of March", () => {
      expect(
        Calendar.dayNumber([2024, 3, 1]) - Calendar.dayNumber([2024, 2, 29]),
      ).toEqual(1);
    });

    it("follows the last day of a year with the first of the next", () => {
      expect(
        Calendar.dayNumber([2027, 1, 1]) - Calendar.dayNumber([2026, 12, 31]),
      ).toEqual(1);
    });

    it("counts 366 days in a leap year", () => {
      expect(
        Calendar.dayNumber([2001, 1, 1]) - Calendar.dayNumber([2000, 1, 1]),
      ).toEqual(366);
    });
  });

  describe("fromDayNumber", () => {
    it("undoes dayNumber", () => {
      const days = [
        [1969, 12, 31],
        [2000, 2, 29],
        [2026, 11, 12],
        [2100, 3, 1],
      ] satisfies Calendar.Day[];
      expect(
        days.map((day) => Calendar.fromDayNumber(Calendar.dayNumber(day))),
      ).toEqual(days);
    });
  });

  describe("weeks", () => {
    it("gives the requested number of weeks", () => {
      expect(Calendar.weeks(3, [2026, 11, 12]).length).toEqual(3);
    });

    it("starts the current week on its Monday", () => {
      expect(Calendar.weeks(2, [2026, 11, 12]).at(-1)?.[0]).toEqual([
        2026, 11, 9,
      ]);
    });

    it("ends the current week on its Sunday, after today", () => {
      expect(Calendar.weeks(2, [2026, 11, 12]).at(-1)?.at(-1)).toEqual([
        2026, 11, 15,
      ]);
    });

    it("puts the earliest week first", () => {
      expect(Calendar.weeks(2, [2026, 11, 12])[0]?.[0]).toEqual([2026, 11, 2]);
    });

    it("starts on today when today is a Monday", () => {
      expect(Calendar.weeks(1, [2026, 11, 9])[0]?.[0]).toEqual([2026, 11, 9]);
    });

    it("keeps seven days in every week", () => {
      expect(
        Calendar.weeks(4, [2026, 11, 15]).map((week) => week.length),
      ).toEqual([7, 7, 7, 7]);
    });
  });
});
