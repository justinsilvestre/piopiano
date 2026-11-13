import type { Chip } from "#state/page/sightReadingSummary.ts";
import * as Summary from "#state/page/sightReadingSummary.ts";
import * as Session from "#state/session.ts";
import * as Level from "#state/sightReading/level.ts";
import type { Kind, Pattern } from "#state/sightReading/pattern.ts";
import * as Standing from "#state/sightReading/standing.ts";
import type { Mark } from "#state/ui/standingMark.ts";

/** "Initial level" for the first level, and "Level n of 8" for the others. */
export function levelHeading(atLevel: number): string {
  if (atLevel === Level.first) return "Initial level";
  return `${Level.name(atLevel)} of ${Level.last}`;
}

/**
 * Pairs each pattern with what its chip shows.
 * While exercises are still being prepared, no pattern is shown as not available yet, because the excerpts that contain it may not be known.
 */
export function chipsOf(
  session: Session.Session,
  inReach: readonly string[],
  patterns: readonly Pattern[],
): readonly (readonly [Pattern, Chip])[] {
  const isPreparing =
    Session.isPreparingExercises(session) ||
    Session.piecesWaitingForAnalysis(session) > 0;
  return patterns.map(
    (pattern) =>
      [
        pattern,
        Summary.chipOf(
          isPreparing || inReach.includes(pattern.id),
          Standing.standing(
            pattern.id,
            session.data.exercises,
            session.data.exerciseAttempts,
          ),
        ),
      ] as const,
  );
}

export function kindLabel(kind: Kind): string {
  switch (kind) {
    case "Keys":
      return "Keys";
    case "TimeAndRhythm":
      return "Time and rhythm";
    case "Hands":
      return "Hands";
    case "Chords":
      return "Chords";
    case "Range":
      return "Range";
  }
}

export function markOf(chip: Chip): Mark {
  if (chip.kind === "NotAvailableYet") return "NotAvailable";
  switch (chip.value) {
    case "ComingUp":
      return "ComingUp";
    case "BeingWorkedOn":
      return "WorkedOn";
    case "ReadWell":
      return "Well";
  }
}

export function chipLabel(chip: Chip): string {
  if (chip.kind === "NotAvailableYet") return "not available yet";
  switch (chip.value) {
    case "ComingUp":
      return "coming up";
    case "BeingWorkedOn":
      return "working on";
    case "ReadWell":
      return "read well";
  }
}

/** The name of the ABRSM grade that a level follows. */
export function gradeName(atLevel: number): string {
  return atLevel === Level.first ? "Initial Grade" : `Grade ${atLevel}`;
}
