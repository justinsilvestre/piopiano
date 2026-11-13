/** Local calendar days, for anything that counts what happened on a day. */
import { idiv, modBy, range } from "#core/basics.ts";
import {
  type Month,
  months,
  type Posix,
  toDay,
  toMonth,
  toYear,
  type Zone,
} from "#core/time.ts";

/** A year, a month from 1 to 12, and a day of the month. */
export type Day = readonly [number, number, number];

/** The local year, month, and day of a moment. Two moments have the same key exactly when they fall on the same local day. */
export function dayKey(zone: Zone, time: Posix): Day {
  return [
    toYear(zone, time),
    monthNumber(toMonth(zone, time)),
    toDay(zone, time),
  ];
}

/** Numbers days so that consecutive days have consecutive numbers. 1 January 1970 is day 0. */
export function dayNumber([year, month, day]: Day): number {
  // Counting years from March puts the leap day at the end of the year.
  const marchYear = month <= 2 ? year - 1 : year;
  const era = floorDiv(marchYear, 400);
  const yearOfEra = marchYear - era * 400;
  const dayOfYear = idiv(153 * modBy(12, month + 9) + 2, 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 + idiv(yearOfEra, 4) - idiv(yearOfEra, 100) + dayOfYear;
  return era * daysPerEra + dayOfEra - daysFromYearZeroTo1970;
}

export function fromDayNumber(number: number): Day {
  const shifted = number + daysFromYearZeroTo1970;
  const era = floorDiv(shifted, daysPerEra);
  const dayOfEra = shifted - era * daysPerEra;
  const yearOfEra = idiv(
    dayOfEra -
      idiv(dayOfEra, 1460) +
      idiv(dayOfEra, 36524) -
      idiv(dayOfEra, 146096),
    365,
  );
  const dayOfYear =
    dayOfEra - (365 * yearOfEra + idiv(yearOfEra, 4) - idiv(yearOfEra, 100));
  const marchMonth = idiv(5 * dayOfYear + 2, 153);
  const month = modBy(12, marchMonth + 2) + 1;
  const marchYear = yearOfEra + era * 400;
  return [
    month <= 2 ? marchYear + 1 : marchYear,
    month,
    dayOfYear - idiv(153 * marchMonth + 2, 5) + 1,
  ];
}

/**
 * The last whole weeks up to the one containing today, each from Monday to Sunday, the earliest first.
 * The current week runs past today to its Sunday.
 */
export function weeks(count: number, today: Day): readonly (readonly Day[])[] {
  const todayNumber = dayNumber(today);
  // Day 0 was a Thursday, so a Monday's number plus 3 is a multiple of 7.
  const firstMonday = todayNumber - modBy(7, todayNumber + 3) - 7 * (count - 1);
  return range(0, count - 1).map((week) =>
    range(0, 6).map((weekday) =>
      fromDayNumber(firstMonday + 7 * week + weekday),
    ),
  );
}

function floorDiv(numerator: number, denominator: number): number {
  return Math.floor(numerator / denominator);
}

const daysPerEra = 146097;

const daysFromYearZeroTo1970 = 719468;

function monthNumber(month: Month): number {
  return months.indexOf(month) + 1;
}
