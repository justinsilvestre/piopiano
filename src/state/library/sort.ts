/** The orders the library lists pieces in, and the collections that hold them. */
import { type Comparable, sortBy } from "#core/compare.ts";
import { minimum } from "#core/list.ts";
import * as Collection from "#state/library/collection.ts";
import * as Composer from "#state/library/composer.ts";
import * as Genre from "#state/library/genre.ts";
import * as Piece from "#state/library/piece.ts";
import type { PieceProgress } from "#state/progress/pieceProgress.ts";
import type { PieceGrade } from "#state/sightReading/pieceGrade.ts";

export type Sort =
  | "SetOrder"
  | "RecentlyPracticed"
  | "RecentlyOpened"
  | "DateAdded"
  | "BestScores"
  | "Grade"
  | "Title"
  | "Composer";

export const all: readonly Sort[] = [
  "SetOrder",
  "RecentlyPracticed",
  "RecentlyOpened",
  "DateAdded",
  "BestScores",
  "Grade",
  "Title",
  "Composer",
];

/**
 * The sorts a menu offers. Sorting by date added is offered only where the user's own pieces may be listed, since built-in pieces have no date added.
 * The current sort is always offered, so that the menu can show it as chosen.
 */
export function offered(withOwnPieces: boolean, current: Sort): Sort[] {
  return all.filter(
    (sort) => sort !== "DateAdded" || withOwnPieces || current === sort,
  );
}

export function label(sort: Sort): string {
  switch (sort) {
    case "SetOrder":
      return "Collection order";
    case "RecentlyPracticed":
      return "Recently practiced";
    case "RecentlyOpened":
      return "Recently opened";
    case "DateAdded":
      return "Date added";
    case "BestScores":
      return "Best scores";
    case "Grade":
      return "Grade";
    case "Title":
      return "Title";
    case "Composer":
      return "Composer";
  }
}

/** What sorting needs to know about the library. `collections` are in the order of the set, from beginner to advanced. */
export type Lookups = Readonly<{
  grades: ReadonlyMap<string, PieceGrade>;
  progress: ReadonlyMap<string, PieceProgress>;
  collections: readonly Collection.Collection[];
  piecesById: ReadonlyMap<string, Piece.Piece>;
}>;

export function lookups(
  collectionList: readonly Collection.Collection[],
  grades: ReadonlyMap<string, PieceGrade>,
  progress: ReadonlyMap<string, PieceProgress>,
  library: readonly Piece.Piece[],
): Lookups {
  return {
    grades,
    progress,
    collections: collectionList,
    piecesById: new Map(library.map((piece) => [piece.id, piece])),
  };
}

/**
 * A collection with its matching pieces. `total` counts the collection's pieces that are present, matching or not, and `practiced` the matching pieces with progress.
 * `genres` are the genres of the present pieces, the most common first.
 */
export type Group = Readonly<{
  collection: Collection.Collection;
  pieces: readonly Piece.Piece[];
  total: number;
  practiced: number;
  sharedCredit: Credit | undefined;
  genres: readonly Genre.Genre[];
}>;

/** The composer, or else the arranger, that every piece of a collection has in common. */
export type Credit =
  | { kind: "ComposedBy"; value: string }
  | { kind: "ArrangedBy"; value: string };

/** The name of the composer or arranger. */
export function creditName(credit: Credit): string {
  return credit.value;
}

/**
 * Sorts pieces. In the order of the set, the user's own pieces come first in the order given, then built-in pieces by collection.
 * Pieces with no progress of the kind a sort needs come after the others, in the order of the set, as do pieces whose grade is not known.
 */
export function pieces(
  lookupsUsed: Lookups,
  sort: Sort,
  list: readonly Piece.Piece[],
): Piece.Piece[] {
  return arrange(context(lookupsUsed, list), sort, (piece) => piece, list);
}

/** Groups matching pieces by collection, each group's pieces in the given sort, and orders the groups by the same sort. */
export function collections(
  lookupsUsed: Lookups,
  sort: Sort,
  matching: readonly Piece.Piece[],
): Group[] {
  const sorting = context(lookupsUsed, matching);
  const byCollection = groupByCollection(lookupsUsed.collections, matching);
  const positioned: (readonly [number, Group])[] = [];
  for (const [position, collection] of lookupsUsed.collections.entries()) {
    const members = byCollection.get(collection.id);
    if (members !== undefined)
      positioned.push([
        position,
        toGroup(
          lookupsUsed,
          collection,
          arrange(sorting, sort, (piece) => piece, members),
        ),
      ]);
  }
  return arrangeGroups(sorting, sort, positioned).map(([, group]) => group);
}

function groupByCollection(
  collectionList: readonly Collection.Collection[],
  matching: readonly Piece.Piece[],
): ReadonlyMap<string, Piece.Piece[]> {
  const membership = Collection.membership(collectionList);
  const grouped = new Map<string, Piece.Piece[]>();
  for (const piece of matching.filter(Piece.isBuiltIn)) {
    const collection = membership.get(piece.id);
    if (collection === undefined) continue;
    const members = grouped.get(collection.id) ?? [];
    members.push(piece);
    grouped.set(collection.id, members);
  }
  for (const members of grouped.values()) members.reverse();
  return grouped;
}

function toGroup(
  lookupsUsed: Lookups,
  collection: Collection.Collection,
  sorted: readonly Piece.Piece[],
): Group {
  const present = Collection.presentPieces(lookupsUsed.piecesById, collection);
  return {
    collection,
    pieces: sorted,
    total: present.length,
    practiced: sorted.filter((piece) => lookupsUsed.progress.has(piece.id))
      .length,
    sharedCredit: sharedCredit(present),
    genres: Genre.mostCommonFirst(
      present.flatMap((piece) =>
        piece.genre === undefined ? [] : [piece.genre],
      ),
    ),
  };
}

function sharedCredit(present: readonly Piece.Piece[]): Credit | undefined {
  const composer = sharedBy((piece) => piece.composer, present);
  if (composer !== undefined) return { kind: "ComposedBy", value: composer };
  const arranger = sharedBy((piece) => piece.arranger, present);
  if (arranger !== undefined) return { kind: "ArrangedBy", value: arranger };
  return undefined;
}

function sharedBy(
  credit: (piece: Piece.Piece) => string,
  present: readonly Piece.Piece[],
): string | undefined {
  const [first, ...rest] = present.map(credit);
  if (first === undefined) return undefined;
  return first.trim() !== "" && rest.every((each) => each === first)
    ? first
    : undefined;
}

/**
 * Orders groups by their first piece in the sort, except by title and composer, which go by the collection's title and its first composer.
 * Each group holds at least one piece.
 */
function arrangeGroups(
  sorting: Context,
  sort: Sort,
  groups: readonly (readonly [number, Group])[],
): (readonly [number, Group])[] {
  switch (sort) {
    case "Title":
      return sortByKey(
        ([position, group]) => [group.collection.title.toLowerCase(), position],
        groups,
      );
    case "Composer":
      return sortByKey(
        ([position, group]) => [firstComposerKey(group.pieces), position],
        groups,
      );
    default: {
      const firsts: (readonly [Piece.Piece, readonly [number, Group]])[] = [];
      for (const entry of groups) {
        const first = entry[1].pieces[0];
        if (first !== undefined) firsts.push([first, entry]);
      }
      return arrange(sorting, sort, ([first]) => first, firsts).map(
        ([, entry]) => entry,
      );
    }
  }
}

function firstComposerKey(list: readonly Piece.Piece[]): string {
  return minimum(list.map((piece) => Composer.sortKey(piece.composer))) ?? "";
}

/** What a sort needs, with each piece's place in the order of the set worked out once. */
type Context = Readonly<{
  lookups: Lookups;
  places: ReadonlyMap<string, readonly [number, number, number]>;
}>;

function context(lookupsUsed: Lookups, list: readonly Piece.Piece[]): Context {
  const collectionPlaces = new Map<string, readonly [number, number, number]>();
  for (const [position, collection] of lookupsUsed.collections.entries())
    for (const [inSet, pieceId] of collection.pieces.entries())
      collectionPlaces.set(pieceId, [1, position, inSet]);
  const place = (given: number, piece: Piece.Piece) =>
    Piece.isBuiltIn(piece)
      ? (collectionPlaces.get(piece.id) ?? ([2, given, 0] as const))
      : ([0, given, 0] as const);
  return {
    lookups: lookupsUsed,
    places: new Map(
      list.map((piece, given) => [piece.id, place(given, piece)]),
    ),
  };
}

function setKey(
  sorting: Context,
  piece: Piece.Piece,
): readonly [number, number, number] {
  return sorting.places.get(piece.id) ?? [3, 0, 0];
}

function arrange<T>(
  sorting: Context,
  sort: Sort,
  toPiece: (item: T) => Piece.Piece,
  items: readonly T[],
): T[] {
  const thenSetKey =
    (key: (piece: Piece.Piece) => Comparable) =>
    (piece: Piece.Piece): Comparable => [key(piece), setKey(sorting, piece)];
  const keyFor = (): ((piece: Piece.Piece) => Comparable) => {
    switch (sort) {
      case "SetOrder":
        return (piece) => setKey(sorting, piece);
      case "RecentlyPracticed":
        return thenSetKey((piece) =>
          practicedKey(sorting.lookups.progress, piece),
        );
      case "RecentlyOpened":
        return thenSetKey(openedKey);
      case "DateAdded":
        return thenSetKey(addedKey);
      case "BestScores":
        return thenSetKey((piece) => bestKey(sorting.lookups.progress, piece));
      case "Grade":
        return thenSetKey((piece) =>
          gradeKey(sorting.lookups.grades.get(piece.id)),
        );
      case "Title":
        return thenSetKey((piece) => piece.title.toLowerCase());
      case "Composer":
        return thenSetKey((piece) => [
          Composer.sortKey(piece.composer),
          piece.title.toLowerCase(),
        ]);
    }
  };
  const key = keyFor();
  return sortByKey((item) => key(toPiece(item)), items);
}

/** Sorts the latest first, and pieces never practiced after the others. */
function practicedKey(
  progress: ReadonlyMap<string, PieceProgress>,
  piece: Piece.Piece,
): readonly [number, number] {
  const pieceProgress = progress.get(piece.id);
  return pieceProgress === undefined
    ? [1, 0]
    : [0, -pieceProgress.lastPracticedAt];
}

/** Sorts the latest first, and pieces never opened, whose time is 0, after the others. */
function openedKey(piece: Piece.Piece): readonly [number, number] {
  return piece.lastOpenedAt === 0 ? [1, 0] : [0, -piece.lastOpenedAt];
}

/** Sorts the latest first, and built-in pieces, which have no date added, after the others. */
function addedKey(piece: Piece.Piece): readonly [number, number] {
  return piece.addedAt === 0 ? [1, 0] : [0, -piece.addedAt];
}

/** Sorts the highest first: by percentage, then a perfect run, then Perform before Learn. */
function bestKey(
  progress: ReadonlyMap<string, PieceProgress>,
  piece: Piece.Piece,
): Comparable {
  const best = progress.get(piece.id)?.best;
  if (best === undefined) return [1, [0, 0, 0]];
  return [
    0,
    [
      -best.score.percent,
      rankUnless(best.score.perfect),
      rankUnless(best.mode === "PerformMode"),
    ],
  ];
}

function rankUnless(isFirst: boolean): number {
  return isFirst ? 0 : 1;
}

/** Sorts known grades first, easiest first, and a harder passage after none. */
function gradeKey(
  pieceGrade: PieceGrade | undefined,
): readonly [number, number] {
  return pieceGrade === undefined
    ? [1000, 0]
    : [pieceGrade.grade, pieceGrade.harderPassage?.grade ?? 0];
}

/** Sorts by a key worked out once for each item rather than at each comparison. */
function sortByKey<T>(key: (item: T) => Comparable, items: readonly T[]): T[] {
  return sortBy(key, items);
}
