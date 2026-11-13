/**
 * What the development-only page of example exercises shows, worked out from the session.
 * The view is in `ExerciseSamplesView.tsx`.
 */

import { filterMap } from "#core/list.ts";
import * as Summary from "#state/page/sightReadingSummary.ts";
import { findPiece, type Session } from "#state/session.ts";
import type { Entry } from "#state/sightReading/exerciseIndex.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import * as PatternSet from "#state/sightReading/patternSet.ts";

/** The lines under an excerpt: where it comes from, how it was adapted, and the patterns it contains. */
export function caption(session: Session, entry: Entry): string[] {
  const piece = findPiece(entry.pieceId, session);
  const source = piece ? `${piece.composer}, ${piece.title}` : entry.pieceId;
  const patternNames = filterMap(
    Pattern.byId,
    PatternSet.toIds(entry.patterns),
  ).map((pattern) => pattern.name);
  const patternIds = PatternSet.toIds(entry.patterns);
  return [
    `${source}, measures ${entry.firstMeasure + 1}–${entry.lastMeasure + 1}, ♩ = ${entry.tempoBpm}`,
    entry.adaptations.length === 0
      ? "As written"
      : entry.adaptations
          .map((each) => Summary.adaptationText(patternIds, each))
          .join(", ") + (entry.isAlternative ? " (alternative fit)" : ""),
    `Patterns: ${patternNames.join(", ")}`,
  ];
}
