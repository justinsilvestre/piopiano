import type { Day } from "#state/calendar.ts";
import type { DayMark } from "#state/page/sightReadingSummary.ts";
import type { Kind } from "#state/sightReading/exerciseAttempt.ts";
import * as Format from "#state/ui/format.ts";

/** The month that starts in the week, and for the first week otherwise the month it begins in. */
export function monthLabel(index: number, days: readonly Day[]): string {
  const first = days.find(([, , day]) => day === 1);
  if (first !== undefined) return Format.monthName(first[1]);
  const start = days[0];
  if (index === 0 && start !== undefined) return Format.monthName(start[1]);
  return "";
}

export function markClass(mark: DayMark): string {
  switch (mark) {
    case "SetCompleted":
      return "set-day-completed";
    case "SetStarted":
      return "set-day-started";
    default:
      return "set-day-none";
  }
}

export function markText(
  dailyGoal: number,
  done: number,
  mark: DayMark,
): string {
  switch (mark) {
    case "SetCompleted":
      return `set completed, ${Format.quantity(done, "exercise", "exercises")}`;
    case "SetStarted":
      return `${done} of ${Format.quantity(dailyGoal, "exercise", "exercises")}`;
    default:
      return "no exercises";
  }
}

export function kindNote(kind: Kind): readonly string[] {
  switch (kind) {
    case "Repeat":
      return ["repeat"];
    case "Stretch":
      return ["stretch"];
    case "LevelCheck":
      return ["level check"];
    case "Placement":
      return ["placement"];
    default:
      return [];
  }
}
