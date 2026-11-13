/**
 * Times and calendar dates as Elm's `Time` module gives them. A time is milliseconds since the Unix epoch,
 * and a zone is a fixed offset from UTC, as `Time.here` gives it.
 */

/** Milliseconds since 1 January 1970, UTC. */
export type Posix = number;

/** A time zone as a fixed offset from UTC, in minutes. */
export type Zone = { readonly offsetMinutes: number };

export const utc: Zone = { offsetMinutes: 0 };

export const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;
export type Month = (typeof months)[number];

export const weekdays = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;
export type Weekday = (typeof weekdays)[number];

function shifted(zone: Zone, time: Posix): Date {
  return new Date(time + zone.offsetMinutes * 60000);
}

export const toYear = (zone: Zone, time: Posix): number =>
  shifted(zone, time).getUTCFullYear();
export const toMonth = (zone: Zone, time: Posix): Month =>
  months[shifted(zone, time).getUTCMonth()] as Month;
export const toDay = (zone: Zone, time: Posix): number =>
  shifted(zone, time).getUTCDate();
export const toWeekday = (zone: Zone, time: Posix): Weekday =>
  weekdays[(shifted(zone, time).getUTCDay() + 6) % 7] as Weekday;
export const toHour = (zone: Zone, time: Posix): number =>
  shifted(zone, time).getUTCHours();
export const toMinute = (zone: Zone, time: Posix): number =>
  shifted(zone, time).getUTCMinutes();
export const toSecond = (zone: Zone, time: Posix): number =>
  shifted(zone, time).getUTCSeconds();
