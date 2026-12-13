/** The offer to switch sections, shown at the measure the user tapped outside the section they are working on. */

import { equals } from "#core/equals.ts";
import * as Section from "#state/library/section.ts";
import type { Model } from "#state/page/piece.ts";
import type { Suggested } from "#state/page/sectionSuggestions.ts";
import * as Session from "#state/session.ts";

/** What choosing an option selects: the whole piece, one of the user's sections, or a suggested section as a temporary section. */
export type Target =
  | Readonly<{ kind: "WholePiece" }>
  | Readonly<{ kind: "Saved"; sectionId: string }>
  | Readonly<{ kind: "Suggested"; suggested: Suggested }>;

/** Where choosing an option puts the cursor: at the measure the user tapped, or at the start of the chosen section. */
export type CursorPlace = "AtTappedMeasure" | "AtSectionStart";

/** A choice in the offer, with its name and its first and last measures. */
export type Option = Readonly<{
  target: Target;
  name: string;
  startMeasure: number;
  endMeasure: number;
}>;

/** How many of the user's own sections the offer lists at most, besides the suggestions and the whole piece. */
const maxSavedOptions = 3;

/**
 * The choices offered for a tapped measure: up to three of the user's sections that include it, shortest first,
 * then each listed suggestion that includes it and is not already one of their sections, then the whole piece.
 */
export function options(
  session: Session.Session,
  measure: number,
  model: Model,
): Option[] {
  if (model.score.kind !== "Loaded") return [];
  const wholePiece: Option = {
    target: { kind: "WholePiece" },
    name: "Whole piece",
    startMeasure: model.score.firstMeasure,
    endMeasure: model.score.lastMeasure,
  };
  return [
    ...savedOptions(session, measure, model),
    ...suggestedOptions(session, measure, model),
    wholePiece,
  ];
}

/** Whether the option's section begins before the tapped measure, so that it can be chosen from its start instead. */
export function startsBefore(measure: number, option: Option): boolean {
  return option.startMeasure < measure;
}

function savedOptions(
  session: Session.Session,
  measure: number,
  model: Model,
): Option[] {
  return savedContaining(session, measure, model)
    .filter((section) => section.id !== model.selectedSectionId)
    .slice(0, maxSavedOptions)
    .map((section) => ({
      target: { kind: "Saved", sectionId: section.id },
      name: section.name,
      startMeasure: section.startMeasure,
      endMeasure: section.endMeasure,
    }));
}

function suggestedOptions(
  session: Session.Session,
  measure: number,
  model: Model,
): Option[] {
  if (model.suggestions.kind !== "Listed") return [];
  const taken = [
    ...savedContaining(session, measure, model).map(
      (section) => [section.startMeasure, section.endMeasure] as const,
    ),
    ...(model.temporaryRange === undefined ? [] : [model.temporaryRange]),
  ];
  return model.suggestions.value
    .filter(
      (suggested) =>
        suggested.startMeasure <= measure &&
        measure <= suggested.endMeasure &&
        !taken.some((range) =>
          equals(range, [suggested.startMeasure, suggested.endMeasure]),
        ),
    )
    .map((suggested) => ({
      target: { kind: "Suggested", suggested },
      name: suggested.name,
      startMeasure: suggested.startMeasure,
      endMeasure: suggested.endMeasure,
    }));
}

/** The user's sections that include the measure, shortest first. */
function savedContaining(
  session: Session.Session,
  measure: number,
  model: Model,
): Section.Section[] {
  return Section.containing(
    measure,
    Session.sectionsForPiece(model.piece.id, session),
  );
}
