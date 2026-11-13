/** What the library shows when a typed search, with the chosen chips, matches nothing: why, and nearby searches that do match. */
import { filterMap, minimum } from "#core/list.ts";
import type {
  Condition,
  Facet,
  Selection,
  Source,
} from "#state/library/facets.ts";
import * as Facets from "#state/library/facets.ts";
import * as Genre from "#state/library/genre.ts";
import * as Period from "#state/library/period.ts";
import * as PieceGrade from "#state/sightReading/pieceGrade.ts";

/** Why nothing matches, naming the search and the chips: "Nothing called "nocturne" is at Grade 2." */
export function explanation(selection: Selection): string {
  const search = searched(selection);
  const chosen = phrases(selection);
  if (search !== undefined && chosen.length === 0)
    return `Nothing is called ${quoted(search)}.`;
  if (search !== undefined)
    return `Nothing called ${quoted(search)} is ${joinWithAnd(chosen)}.`;
  if (chosen.length === 0) return "The library is empty.";
  return `Nothing is ${joinWithAnd(chosen)}.`;
}

/** With a grade chosen, the easiest grade at which pieces match everything else: "Pieces called "nocturne" start at Grade 4." */
export function startHint(
  selection: Selection,
  gradeCounts: readonly (readonly [number, number])[],
): string | undefined {
  const easiest = minimum(
    gradeCounts.filter(([, count]) => count > 0).map(([grade]) => grade),
  );
  if (selection.grade === undefined || easiest === undefined) return undefined;
  const search = searched(selection);
  const subject =
    search === undefined
      ? "Matching pieces"
      : `Pieces called ${quoted(search)}`;
  return `${subject} start at ${PieceGrade.label(easiest)}.`;
}

/** The search that drops one condition, as in ""nocturne" at any grade" or "Everything at Grade 2". */
export function relaxationLabel(
  selection: Selection,
  condition: Condition,
): string {
  const relaxed = Facets.relax(condition, selection);
  const relaxedSearch = searched(relaxed);
  const subject =
    relaxedSearch === undefined ? "Everything" : quoted(relaxedSearch);
  return [subject, ...phrases(relaxed), ...droppedPhrase(condition)].join(" ");
}

function droppedPhrase(condition: Condition): string[] {
  switch (condition.kind) {
    case "Chosen":
      return [anyPhrase(condition.value)];
    case "Searched":
      return [];
    case "LeftOutHarderPassages":
      return ["including pieces with harder passages"];
  }
}

function anyPhrase(facet: Facet): string {
  switch (facet) {
    case "SourceFacet":
      return "built in or your own";
    case "GradeFacet":
      return "at any grade";
    case "PeriodFacet":
      return "from any period";
    case "GenreFacet":
      return "in any genre";
    case "ComposerFacet":
      return "by any composer";
  }
}

function searched(selection: Selection): string | undefined {
  return selection.search.trim() === "" ? undefined : selection.search.trim();
}

function quoted(text: string): string {
  return `"${text}"`;
}

/** The chosen chips as phrases that follow "is", as in "at Grade 2" or "by Chopin". */
function phrases(selection: Selection): string[] {
  return filterMap(
    (phrase) => phrase,
    [
      selection.source === undefined
        ? undefined
        : sourcePhrase(selection.source),
      selection.grade === undefined ? undefined : gradePhrase(selection.grade),
      selection.period === undefined
        ? undefined
        : `from the ${Period.label(selection.period)} period`,
      selection.genre === undefined
        ? undefined
        : `in the ${Genre.label(selection.genre).toLowerCase()} genre`,
      selection.composer === undefined ? undefined : `by ${selection.composer}`,
      selection.leaveOutHarderPassages ? "without harder passages" : undefined,
    ],
  );
}

function sourcePhrase(source: Source): string {
  switch (source) {
    case "Yours":
      return "among your pieces";
    case "BuiltIn":
      return "among the built-in pieces";
  }
}

function gradePhrase(grade: number): string {
  if (grade <= 0) return "at Initial grade";
  if (grade >= PieceGrade.beyond) return "beyond Grade 8";
  return `at ${PieceGrade.label(grade)}`;
}

function joinWithAnd(items: readonly string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0] as string;
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}
