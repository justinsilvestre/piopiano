/** What was practiced on one square of the practice calendar, and how it is described. */
import type { Day } from "#state/calendar.ts";
import * as PracticeDays from "#state/progress/practiceDays.ts";
import * as Format from "#state/ui/format.ts";

export type Kind = "NoPractice" | "SightReadingOnly" | "PlayingOnly" | "Both";

export function kindOf(
  day: Day,
  practiceDays: PracticeDays.PracticeDays,
): Kind {
  const kinds = PracticeDays.kindsOn(day, practiceDays);
  if (kinds.sightReading && kinds.playing) return "Both";
  if (kinds.sightReading) return "SightReadingOnly";
  if (kinds.playing) return "PlayingOnly";
  return "NoPractice";
}

/** The date and what was practiced, for the hover text and the screen-reader label of a square. */
export function description(day: Day, kind: Kind): string {
  return `${Format.calendarDay(day)}: ${practiced(kind)}`;
}

function practiced(kind: Kind): string {
  switch (kind) {
    case "NoPractice":
      return "no practice";
    case "SightReadingOnly":
      return "sight-reading";
    case "PlayingOnly":
      return "pieces or scales";
    case "Both":
      return "sight-reading, and pieces or scales";
  }
}
