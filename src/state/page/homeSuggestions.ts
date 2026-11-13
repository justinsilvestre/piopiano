/** Home's suggestions: pieces the user has not practiced around their grade, under a heading whose grade is a menu. */
import { range } from "#core/basics.ts";
import * as Facets from "#state/library/facets.ts";
import type { Piece } from "#state/library/piece.ts";
import type { Signal } from "#state/progress/gradeEstimate.ts";
import * as Route from "#state/route.ts";
import type { SuggestionGrade } from "#state/settings.ts";
import * as PieceGrade from "#state/sightReading/pieceGrade.ts";

/** The grade setting, the grade worked out for the user, and the pieces suggested at the grade in use. */
export type Suggested = Readonly<{
  setting: SuggestionGrade;
  estimate: Readonly<{ grade: number; signal: Signal }>;
  pieces: readonly Piece[];
}>;

export const gradeMenuId = "home-grade-menu";

/** The grade suggestions are made at: the one the user chose, or else the one worked out for them. */
export function gradeInUse(
  setting: SuggestionGrade,
  estimate: Readonly<{ grade: number }>,
): number {
  switch (setting.kind) {
    case "WorkedOut":
      return estimate.grade;
    case "ChosenGrade":
      return setting.value;
  }
}

export function atGrade(grade: number): Route.LibraryQuery {
  const query = Route.defaultQuery;
  return { ...query, selection: { ...Facets.none, grade } };
}

/** The grade menu's choices, given the grade worked out for the user: "Match my playing (Grade 3)", then every grade from Initial to Beyond 8. */
export function gradeOptions(
  workedOut: number,
): readonly (readonly [string, SuggestionGrade])[] {
  return [
    [`Match my playing (${gradeName(workedOut)})`, { kind: "WorkedOut" }],
    ...range(0, PieceGrade.beyond).map(
      (grade) =>
        [gradeName(grade), { kind: "ChosenGrade", value: grade }] as const,
    ),
  ];
}

/** A grade's short name, as on the Library's grade chips: "Initial", "Grade 3", or "Beyond 8". */
export function gradeName(grade: number): string {
  return grade >= PieceGrade.beyond ? "Beyond 8" : PieceGrade.label(grade);
}
