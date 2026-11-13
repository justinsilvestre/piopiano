/**
 * Narrowing the library by chips in several facets (where a piece comes from, its grade, period, genre, and composer), by a typed search, and by leaving out pieces with harder passages.
 * Each facet holds at most one choice.
 */
import { range } from "#core/basics.ts";
import { equals } from "#core/equals.ts";
import { filterMap } from "#core/list.ts";
import * as Collection from "#state/library/collection.ts";
import * as Composer from "#state/library/composer.ts";
import * as Genre from "#state/library/genre.ts";
import * as Period from "#state/library/period.ts";
import * as Piece from "#state/library/piece.ts";
import type { PieceGrade } from "#state/sightReading/pieceGrade.ts";
import * as PieceGradeModule from "#state/sightReading/pieceGrade.ts";

/** `Yours` stands for the pieces the user added, `BuiltIn` for those that ship with the app. */
export type Source = "Yours" | "BuiltIn";

/** What the user has chosen. A composer is named as written in the pieces' details. */
export type Selection = Readonly<{
  source: Source | undefined;
  grade: number | undefined;
  period: Period.Period | undefined;
  genre: Genre.Genre | undefined;
  composer: string | undefined;
  search: string;
  leaveOutHarderPassages: boolean;
}>;

export type Facet =
  | "SourceFacet"
  | "GradeFacet"
  | "PeriodFacet"
  | "GenreFacet"
  | "ComposerFacet";

/** Something that narrows the list, which the user can drop to find more pieces. */
export type Condition =
  | { kind: "Chosen"; value: Facet }
  | { kind: "Searched" }
  | { kind: "LeftOutHarderPassages" };

/** The number of pieces each chip would show, in the order the chips appear. A source of `undefined` stands for all pieces. */
export type Counts = Readonly<{
  sources: readonly (readonly [Source | undefined, number])[];
  grades: readonly (readonly [number, number])[];
  periods: readonly (readonly [Period.Period, number])[];
  genres: readonly (readonly [Genre.Genre, number])[];
  composers: readonly (readonly [string, number])[];
}>;

/** The library's pieces with what the facets need to know about each, worked out once. */
export type Index = Readonly<{
  entries: readonly Entry[];
  composers: readonly string[];
}>;

type Entry = Readonly<{
  piece: Piece.Piece;
  source: Source;
  grade: number | undefined;
  hasHarderPassage: boolean;
  collectionId: string | undefined;
}>;

export const none: Selection = {
  source: undefined,
  grade: undefined,
  period: undefined,
  genre: undefined,
  composer: undefined,
  search: "",
  leaveOutHarderPassages: false,
};

export function isNarrowed(selection: Selection): boolean {
  return (
    !equals(selection, { ...none, search: selection.search }) ||
    selection.search.trim() !== ""
  );
}

/** Clears a facet's choice. Clearing the grade also stops leaving out pieces with harder passages, since that choice is offered only with a grade. */
export function clear(facet: Facet, selection: Selection): Selection {
  if (facet === "GradeFacet")
    return { ...selection, grade: undefined, leaveOutHarderPassages: false };
  return without(facet, selection);
}

export function relax(condition: Condition, selection: Selection): Selection {
  switch (condition.kind) {
    case "Chosen":
      return clear(condition.value, selection);
    case "Searched":
      return { ...selection, search: "" };
    case "LeftOutHarderPassages":
      return { ...selection, leaveOutHarderPassages: false };
  }
}

function without(facet: Facet, selection: Selection): Selection {
  switch (facet) {
    case "SourceFacet":
      return { ...selection, source: undefined };
    case "GradeFacet":
      return { ...selection, grade: undefined };
    case "PeriodFacet":
      return { ...selection, period: undefined };
    case "GenreFacet":
      return { ...selection, genre: undefined };
    case "ComposerFacet":
      return { ...selection, composer: undefined };
  }
}

/** Works out the facets of every piece, for the library's collections and the grades known so far. */
export function index(
  collections: readonly Collection.Collection[],
  grades: ReadonlyMap<string, PieceGrade>,
  pieces: readonly Piece.Piece[],
): Index {
  const membership = Collection.membership(collections);
  const entry = (piece: Piece.Piece): Entry => {
    const pieceGrade = grades.get(piece.id);
    return {
      piece,
      source: Piece.isBuiltIn(piece) ? "BuiltIn" : "Yours",
      grade: pieceGrade?.grade,
      hasHarderPassage: pieceGrade?.harderPassage !== undefined,
      collectionId: membership.get(piece.id)?.id,
    };
  };
  return {
    entries: pieces.map(entry),
    composers: Composer.tally(pieces.map((piece) => piece.composer)).map(
      ([composer]) => composer,
    ),
  };
}

/** The pieces that match the selection, in the order they were given. A piece whose grade is not known matches no grade. */
export function matching(
  selection: Selection,
  { entries }: Index,
): Piece.Piece[] {
  return entries
    .filter((entry) => isMatch(selection, entry))
    .map((entry) => entry.piece);
}

/** How many pieces each chip would show if it were chosen in its facet, with every other choice kept. */
export function counts(
  selection: Selection,
  { entries, composers }: Index,
): Counts {
  const searched = entries.filter((entry) => isSearchMatch(selection, entry));
  const matchingWithout = (facet: Facet) =>
    searched.filter((entry) => isFacetMatch(without(facet, selection), entry));
  const bySource = matchingWithout("SourceFacet");
  const byGrade = tally((entry) => entry.grade, matchingWithout("GradeFacet"));
  const byPeriod = tally(
    (entry) =>
      entry.piece.period === undefined
        ? undefined
        : Period.label(entry.piece.period),
    matchingWithout("PeriodFacet"),
  );
  const byGenre = tally(
    (entry) =>
      entry.piece.genre === undefined
        ? undefined
        : Genre.label(entry.piece.genre),
    matchingWithout("GenreFacet"),
  );
  const byComposer = tally(
    (entry) => entry.piece.composer,
    matchingWithout("ComposerFacet"),
  );
  return {
    sources: [
      [undefined, bySource.length],
      ["Yours", countWhere((entry) => entry.source === "Yours", bySource)],
      ["BuiltIn", countWhere((entry) => entry.source === "BuiltIn", bySource)],
    ],
    grades: range(0, PieceGradeModule.beyond).map(
      (grade) => [grade, lookup(grade, byGrade)] as const,
    ),
    periods: Period.all.map(
      (period) => [period, lookup(Period.label(period), byPeriod)] as const,
    ),
    genres: Genre.all.map(
      (genre) => [genre, lookup(Genre.label(genre), byGenre)] as const,
    ),
    composers: composers.map(
      (composer) => [composer, lookup(composer, byComposer)] as const,
    ),
  };
}

/** With a grade chosen, how many of the user's own pieces match everything else but are left out because their grade is not known. */
export function hiddenForUnknownGrade(
  selection: Selection,
  { entries }: Index,
): number {
  if (selection.grade === undefined) return 0;
  return countWhere(
    (entry) =>
      entry.source === "Yours" &&
      entry.grade === undefined &&
      isMatch(without("GradeFacet", selection), entry),
    entries,
  );
}

/** How many pieces match, and how many collections the matching built-in pieces belong to. */
export function summary(
  selection: Selection,
  { entries }: Index,
): Readonly<{ pieces: number; collections: number }> {
  const matched = entries.filter((entry) => isMatch(selection, entry));
  return {
    pieces: matched.length,
    collections: new Set(filterMap((entry) => entry.collectionId, matched))
      .size,
  };
}

/** Each condition that narrows the list, with how many pieces would match were it dropped as `relax` drops it. */
export function relaxations(
  selection: Selection,
  { entries }: Index,
): readonly (readonly [Condition, number])[] {
  return conditions(selection).map(
    (condition) =>
      [
        condition,
        countWhere(
          (entry) => isMatch(relax(condition, selection), entry),
          entries,
        ),
      ] as const,
  );
}

function conditions(selection: Selection): Condition[] {
  const all: readonly (readonly [Condition, boolean])[] = [
    [{ kind: "Searched" }, selection.search.trim() !== ""],
    [{ kind: "Chosen", value: "SourceFacet" }, selection.source !== undefined],
    [{ kind: "Chosen", value: "GradeFacet" }, selection.grade !== undefined],
    [{ kind: "Chosen", value: "PeriodFacet" }, selection.period !== undefined],
    [{ kind: "Chosen", value: "GenreFacet" }, selection.genre !== undefined],
    [
      { kind: "Chosen", value: "ComposerFacet" },
      selection.composer !== undefined,
    ],
    [{ kind: "LeftOutHarderPassages" }, selection.leaveOutHarderPassages],
  ];
  return all.filter(([, isChosen]) => isChosen).map(([condition]) => condition);
}

function isMatch(selection: Selection, entry: Entry): boolean {
  return isSearchMatch(selection, entry) && isFacetMatch(selection, entry);
}

function isSearchMatch(selection: Selection, entry: Entry): boolean {
  return (
    Piece.matches(selection.search, entry.piece) &&
    !(selection.leaveOutHarderPassages && entry.hasHarderPassage)
  );
}

function isFacetMatch(selection: Selection, entry: Entry): boolean {
  return (
    allows(selection.source, entry.source) &&
    allows(selection.grade, entry.grade) &&
    allows(selection.period, entry.piece.period) &&
    allows(selection.genre, entry.piece.genre) &&
    allows(selection.composer, entry.piece.composer)
  );
}

function allows<T extends number | string>(
  chosen: T | undefined,
  value: T | undefined,
): boolean {
  return chosen === undefined || chosen === value;
}

function tally<K extends number | string>(
  key: (entry: Entry) => K | undefined,
  entries: readonly Entry[],
): ReadonlyMap<K, number> {
  const tallied = new Map<K, number>();
  for (const entry of entries) {
    const value = key(entry);
    if (value !== undefined) tallied.set(value, lookup(value, tallied) + 1);
  }
  return tallied;
}

function lookup<K>(key: K, tallied: ReadonlyMap<K, number>): number {
  return tallied.get(key) ?? 0;
}

function countWhere<T>(isCounted: (item: T) => boolean, items: readonly T[]) {
  let count = 0;
  for (const item of items) if (isCounted(item)) count++;
  return count;
}
