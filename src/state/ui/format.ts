/** Short human-readable forms of numbers and times. */

import { idiv, modBy } from "#core/basics.ts";
import type { Month, Posix, Zone } from "#core/time.ts";
import * as Time from "#core/time.ts";
import type { Day } from "#state/calendar.ts";
import * as Calendar from "#state/calendar.ts";

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** A share as a percentage, or an en dash when there is nothing to score yet. */
export function percentOrDash(value: number | undefined): string {
  return value === undefined ? "–" : percent(value);
}

/** A count followed by the singular or plural form of a noun, for example "1 piece" or "3 pieces". */
export function quantity(
  count: number,
  singular: string,
  plural: string,
): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Items joined into a phrase, as in "5, 12, and 13". */
export function joinWithAnd(items: readonly string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0] as string;
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/** A duration in milliseconds as minutes and seconds, for example "3m 05s". */
export function duration(ms: number): string {
  const totalSeconds = idiv(ms, 1000);
  const seconds = modBy(60, totalSeconds);
  return `${idiv(totalSeconds, 60)}m ${String(seconds).padStart(2, "0")}s`;
}

/** Time spent practicing, in milliseconds, rounded down to the minute: "< 1 min", "50 min", or "1 h 40". */
export function practiceTime(ms: number): string {
  const minutes = idiv(ms, 60000);
  if (minutes < 1) return "< 1 min";
  if (minutes < 60) return `${minutes} min`;
  return `${idiv(minutes, 60)} h ${String(modBy(60, minutes)).padStart(2, "0")}`;
}

export function date(zone: Zone, time: Posix): string {
  const month = String(monthNumber(Time.toMonth(zone, time))).padStart(2, "0");
  const day = String(Time.toDay(zone, time)).padStart(2, "0");
  return `${Time.toYear(zone, time)}-${month}-${day}`;
}

/** A date with the time of day, for example "2026-12-08 18:21". */
export function dateAndTime(zone: Zone, time: Posix): string {
  const minutes = modBy(24 * 60, idiv(time, 60000) + zone.offsetMinutes);
  const clock = [idiv(minutes, 60), modBy(60, minutes)]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return `${date(zone, time)} ${clock}`;
}

/** A date with the time of day to the second, for example "2026-12-08 18:21:07". */
export function dateAndTimeWithSeconds(zone: Zone, time: Posix): string {
  const seconds = modBy(60, idiv(time, 1000));
  return `${dateAndTime(zone, time)}:${String(seconds).padStart(2, "0")}`;
}

/** The day of a moment as seen from now: "Today", "Yesterday", or a date such as "Nov 3", with the year when it is another year. */
export function shortDay(zone: Zone, now: Posix, time: Posix): string {
  const moment = Calendar.dayKey(zone, time);
  const [year, , day] = moment;
  const daysAgo =
    Calendar.dayNumber(Calendar.dayKey(zone, now)) - Calendar.dayNumber(moment);
  if (daysAgo === 0) return "Today";
  if (daysAgo === 1) return "Yesterday";
  const yearSuffix = year === Time.toYear(zone, now) ? "" : `, ${year}`;
  return `${Time.toMonth(zone, time)} ${day}${yearSuffix}`;
}

/** A local day with its weekday, for example "Mon, Nov 9, 2026". */
export function calendarDay(moment: Day): string {
  const [year, month, day] = moment;
  return `${weekdayName(moment)}, ${monthName(month)} ${day}, ${year}`;
}

/** The abbreviated name of a month given by its number from 1 to 12. */
export function monthName(month: number): string {
  return Time.months[Math.max(0, month - 1)] ?? "";
}

function weekdayName(day: Day): string {
  // Day 0 of the day numbering was a Thursday.
  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return weekdays[modBy(7, Calendar.dayNumber(day) + 3)] ?? "";
}

function monthNumber(month: Month): number {
  return Time.months.indexOf(month) + 1;
}
