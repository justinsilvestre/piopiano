/**
 * Times and calendar dates. A time is milliseconds since the Unix epoch,
 * and a zone is a fixed offset from UTC.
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

function shifted(zone: Zone, time: Posix): Date {
  return new Date(time + zone.offsetMinutes * 60000);
}

export const toYear = (zone: Zone, time: Posix): number =>
  shifted(zone, time).getUTCFullYear();
export const toMonth = (zone: Zone, time: Posix): Month =>
  months[shifted(zone, time).getUTCMonth()] as Month;
export const toDay = (zone: Zone, time: Posix): number =>
  shifted(zone, time).getUTCDate();
