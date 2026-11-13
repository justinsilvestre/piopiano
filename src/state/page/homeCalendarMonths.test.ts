import * as Calendar from "#state/calendar.ts";
import * as Months from "#state/page/homeCalendarMonths.ts";

describe("Page.HomeCalendarMonths", () => {
  describe("labels", () => {
    it("names the month that starts in a week", () => {
      expect(
        Months.labels(Calendar.weeks(3, [2026, 11, 12])).map(
          (label) => label ?? "",
        ),
      ).toEqual(["Nov", "", ""]);
    });

    it("leaves weeks without a month start unlabeled", () => {
      expect(Months.labels(Calendar.weeks(2, [2026, 11, 20]))).toEqual([
        undefined,
        undefined,
      ]);
    });

    it("labels a week where the first falls on a Sunday", () => {
      expect(Months.labels(Calendar.weeks(1, [2026, 10, 28]))).toEqual(["Nov"]);
    });
  });
});
