/**
 * The practice calendar and streak in the side column of Home.
 * It is absent until the first day of practice.
 */
import type { Kind } from "#state/page/homeCalendarDay.ts";

export const weekCount = 20;

export function currentText(current: number): string {
  return current === 0 ? "No streak yet" : `${current}-day streak`;
}

export function keepGoingText(
  streak: Readonly<{ current: number; practicedToday: boolean }>,
): string {
  return streak.practicedToday
    ? "Practiced today"
    : `Practice today to make it ${streak.current + 1}`;
}

export function kindClass(kind: Kind): string {
  switch (kind) {
    case "NoPractice":
      return "home-calendar-day-none";
    case "SightReadingOnly":
      return "home-calendar-day-sight-reading";
    case "PlayingOnly":
      return "home-calendar-day-playing";
    case "Both":
      return "home-calendar-day-both";
  }
}

export function todayClass(isToday: boolean): string {
  return isToday ? " home-calendar-day-today" : "";
}
