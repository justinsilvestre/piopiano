/** The lists of the user's pieces that Home can show under its switchable heading. */
import { type Comparable, sortBy } from "#core/compare.ts";
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
import { filterMap } from "#core/list.ts";
import type { Posix } from "#core/time.ts";
import type { Piece } from "#state/library/piece.ts";
import type { Best, PieceProgress } from "#state/progress/pieceProgress.ts";

export type HomeList = "RecentlyPracticed" | "RecentlyOpened" | "BestScores";

export const all: readonly HomeList[] = [
  "RecentlyPracticed",
  "RecentlyOpened",
  "BestScores",
];

export function label(homeList: HomeList): string {
  switch (homeList) {
    case "RecentlyPracticed":
      return "Recently practiced";
    case "RecentlyOpened":
      return "Recently opened";
    case "BestScores":
      return "Best scores";
  }
}

/**
 * Picks and orders the pieces of a list, with the progress of each practiced piece by piece id.
 * When the chosen list is empty it falls back to recently opened pieces; `list` says which list was used.
 */
export function arrange(
  progress: ReadonlyMap<string, PieceProgress>,
  homeList: HomeList,
  pieces: readonly Piece[],
): Readonly<{ list: HomeList; pieces: readonly Piece[] }> {
  const chosen = piecesOf(progress, homeList, pieces);
  if (homeList === "RecentlyOpened")
    return { list: "RecentlyOpened", pieces: chosen };
  if (chosen.length === 0)
    return {
      list: "RecentlyOpened",
      pieces: piecesOf(progress, "RecentlyOpened", pieces),
    };
  return { list: homeList, pieces: chosen };
}

function piecesOf(
  progress: ReadonlyMap<string, PieceProgress>,
  homeList: HomeList,
  pieces: readonly Piece[],
): Piece[] {
  switch (homeList) {
    case "RecentlyPracticed":
      return sortByKey(
        filterMap((piece) => {
          const pieceProgress = progress.get(piece.id);
          return pieceProgress === undefined
            ? undefined
            : ([
                [latestFirst(pieceProgress.lastPracticedAt), titleKey(piece)],
                piece,
              ] as const);
        }, pieces),
      );
    case "RecentlyOpened":
      return sortByKey(
        pieces
          .filter((piece) => piece.lastOpenedAt > 0)
          .map(
            (piece) =>
              [
                [latestFirst(piece.lastOpenedAt), titleKey(piece)],
                piece,
              ] as const,
          ),
      );
    case "BestScores":
      return sortByKey(
        filterMap((piece) => {
          const best = progress.get(piece.id)?.best;
          return best === undefined
            ? undefined
            : ([bestKey(best, piece), piece] as const);
        }, pieces),
      );
  }
}

/** Orders by higher percent, then perfect, then Perform, then most recently reached, then title. */
function bestKey(
  best: Best,
  piece: Piece,
): readonly [readonly [number, number, number], readonly [number, string]] {
  return [
    [
      -best.score.percent,
      firstWhen(best.score.perfect),
      firstWhen(best.mode === "PerformMode"),
    ],
    [latestFirst(best.reachedAt), titleKey(piece)],
  ];
}

function firstWhen(condition: boolean): number {
  return condition ? 0 : 1;
}

function latestFirst(time: Posix): number {
  return -time;
}

function titleKey(piece: Piece): string {
  return piece.title.toLowerCase();
}

function sortByKey(keyed: readonly (readonly [Comparable, Piece])[]): Piece[] {
  return sortBy(([key]) => key, keyed).map(([, piece]) => piece);
}

export function encode(homeList: HomeList): Json {
  switch (homeList) {
    case "RecentlyPracticed":
      return "practiced";
    case "RecentlyOpened":
      return "opened";
    case "BestScores":
      return "best";
  }
}

export const decoder: D.Decoder<HomeList> = D.andThen((name: string) => {
  switch (name) {
    case "practiced":
      return D.succeed<HomeList>("RecentlyPracticed");
    case "opened":
      return D.succeed<HomeList>("RecentlyOpened");
    case "best":
      return D.succeed<HomeList>("BestScores");
    default:
      return D.fail<HomeList>(`Unknown home list: ${name}`);
  }
}, D.string);
