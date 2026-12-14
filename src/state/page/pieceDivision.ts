/** The parts a range of measures falls into while it is being divided, as they are listed and as finishing creates them. */

import { equals } from "#core/equals.ts";
import * as Section from "#state/library/section.ts";
import type { Suggested } from "#state/page/sectionSuggestions.ts";
import * as SectionSuggestions from "#state/page/sectionSuggestions.ts";

/**
 * A range being divided. `divisions` are the measures marked as the start of a new section.
 * When the division comes from suggested sections, `suggested` holds them, so that a part matching one keeps its name and reasons.
 */
export type Division = Readonly<{
  range: readonly [number, number];
  divisions: readonly number[];
  suggested: readonly Suggested[];
}>;

/**
 * One part of the division, with the name its section will get.
 * `suggested` is the suggestion with the same measures, if any; `match` says how the part lines up with the user's own sections.
 */
export type Part = Readonly<{
  first: number;
  last: number;
  name: string;
  suggested: Suggested | undefined;
  match: string | undefined;
  isNew: boolean;
}>;

/** Starts a division of the range, marked where each suggested section after the first begins. */
export function start(
  range: readonly [number, number],
  suggested: readonly Suggested[],
): Division {
  return {
    range,
    divisions: suggested
      .map((suggestion) => suggestion.startMeasure)
      .filter((measure) => measure > range[0]),
    suggested,
  };
}

/** The parts of the division, in order. A part is not new when one of the user's sections, other than the one divided, has the same measures. */
export function parts(
  division: Division,
  sections: readonly Section.Section[],
): Part[] {
  const others = sections.filter(
    (section) =>
      !equals([section.startMeasure, section.endMeasure], division.range),
  );
  return Section.divide(
    division.range[0],
    division.range[1],
    division.divisions,
  ).map(([first, last]) => {
    const suggested = division.suggested.find(
      (suggestion) =>
        suggestion.startMeasure === first && suggestion.endMeasure === last,
    );
    return {
      first,
      last,
      name: suggested?.name ?? Section.rangeName(first, last),
      suggested,
      match: SectionSuggestions.match(others, first, last),
      isNew: !others.some(
        (section) =>
          section.startMeasure === first && section.endMeasure === last,
      ),
    };
  });
}

/** What the list of parts says under a part's name: the reasons for a suggested part, and how it lines up with the user's sections. */
export function notes(part: Part): string[] {
  const match =
    part.match === undefined
      ? []
      : [part.isNew ? part.match : `${part.match}, so no new section`];
  return [...(part.suggested?.reasons ?? []), ...match];
}
