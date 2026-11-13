/** The offer to switch sections, shown at the measure the user tapped outside the section they are working on. */

import type { Model } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import type { Session } from "#state/session.ts";

/** A choice in the offer: the section's id, or `undefined` for the whole piece, with its name and its first and last measures. */
export type Option = readonly [
  string | undefined,
  string,
  readonly [number, number],
];

export function options(
  session: Session,
  measure: number,
  model: Model,
): Option[] {
  return Piece.offeredSections(session, measure, model).map(
    (section) =>
      [
        section.id,
        section.name,
        [section.startMeasure, section.endMeasure],
      ] as const,
  );
}
