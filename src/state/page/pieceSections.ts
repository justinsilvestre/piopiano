/** What the section bar and its menu work out from the piece and the user's sections. */

import { equals } from "#core/equals.ts";
import type { Section } from "#state/library/section.ts";
import * as Section_ from "#state/library/section.ts";
import * as SectionOutline from "#state/library/sectionOutline.ts";
import type { Model, ScoreState } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import type { Attempt, Mode } from "#state/progress/attempt.ts";
import * as Attempt_ from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import type { Hands } from "#state/score/hand.ts";
import * as Key from "#state/score/key.ts";
import * as Session from "#state/session.ts";

export function currentName(session: Session.Session, model: Model): string {
  if (model.temporaryRange !== undefined) {
    const [start, end] = model.temporaryRange;
    return Section_.rangeName(start, end);
  }
  return Piece.selectedSection(session, model)?.name ?? "Whole piece";
}

/** A short name for a range of measures, such as "m. 5–8", or "m. 5" for one measure. */
export function rangeLabel(start: number, end: number): string {
  return start === end ? `m. ${start}` : `m. ${start}–${end}`;
}

export function findSection(
  session: Session.Session,
  model: Model,
  sectionId: string,
): Section | undefined {
  const outline = Piece.outline(session, model);
  if (outline === undefined) return undefined;
  return SectionOutline.rows(outline)
    .map((row) => row.section)
    .find((section) => section.id === sectionId);
}

/** The key of the nearest section above a row, in the outline's nesting, whose key is known, or else the piece's key. */
export function keyAbove(
  model: Model,
  position: number,
  rows: readonly SectionOutline.Row[],
): Key.Key | undefined {
  const row = rows[position];
  if (row === undefined) return undefined;
  let ancestors: SectionOutline.Row[] = [];
  for (const earlier of rows.slice(0, position)) {
    if (earlier.depth < row.depth)
      ancestors = [
        earlier,
        ...ancestors.filter((ancestor) => ancestor.depth < earlier.depth),
      ];
  }
  for (const ancestor of ancestors) {
    const key = sectionKey(model, ancestor.section);
    if (key !== undefined) return key;
  }
  return Piece.pieceKey(model);
}

export function sectionKey(
  model: Model,
  section: Section,
): Key.Key | undefined {
  const [chosen, workedOut] = Piece.sectionKeySources(model, section);
  return Key.shown(chosen, workedOut);
}

/** Whether a section's row in the outline names its key: the whole piece always does, a section only when its key is known and differs from the one above. */
export function showsKey(
  model: Model,
  section: Section,
  above: Key.Key | undefined,
): boolean {
  const key = sectionKey(model, section);
  return (
    section.id === model.piece.id || (key !== undefined && !equals(key, above))
  );
}

/** Whether a line for one hand is shown under a section, because that hand alone has scored higher than both hands in either mode. */
export function showsHandLine(
  attempts: readonly Attempt[],
  hands: Hands,
): boolean {
  return (
    isHigher("LearnMode", attempts, hands) ||
    isHigher("PerformMode", attempts, hands)
  );
}

function isHigher(
  mode: Mode,
  attempts: readonly Attempt[],
  hands: Hands,
): boolean {
  const alone = Score.best(mode, hands, attempts);
  const together = Score.best(mode, "Both", attempts);
  return alone !== undefined && alone.percent > (together?.percent ?? -1);
}

export function sectionAttempts(
  session: Session.Session,
  model: Model,
  sectionId: string,
): Attempt[] {
  return Attempt_.forSection(
    sectionId,
    Session.attemptsForPiece(model.piece.id, session),
  );
}

export function isLoaded(score: ScoreState): boolean {
  return score.kind === "Loaded";
}
