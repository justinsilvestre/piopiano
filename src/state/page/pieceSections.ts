/** What the section bar and its menu work out from the piece and the user's sections. */

import { equals } from "#core/equals.ts";
import type { Section } from "#state/library/section.ts";
import * as Section_ from "#state/library/section.ts";
import * as SectionOutline from "#state/library/sectionOutline.ts";
import type { Model, ScoreState } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import * as Attempt_ from "#state/progress/attempt.ts";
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

/** The attempts of the selected section or the whole piece, or none for a temporary range. */
export function activeAttempts(
  session: Session.Session,
  model: Model,
): Attempt[] {
  const sectionId = Piece.activeSectionId(model);
  return sectionId === undefined
    ? []
    : sectionAttempts(session, model, sectionId);
}

export function isLoaded(score: ScoreState): boolean {
  return score.kind === "Loaded";
}
