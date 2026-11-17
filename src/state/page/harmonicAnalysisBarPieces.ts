/**
 * The pieces a bar is drawn in, for a key the analysis weighs by place: each stretch of the bar with how the key stands there.
 * A key is struck through over the stretch where it first falls beyond its margin, and left out after that until it is back within it.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import {
  keyRanksByPlace,
  type Rank,
  type RankAtPlace,
} from "#state/harmonicAnalysis/beliefRank.ts";

/** A stretch of a bar, in whole notes, with the rank and likelihood of its hypothesis there. */
export type BarPiece = Readonly<{
  start: number;
  end: number;
  rank: Rank;
  likelihood: number;
}>;

/** The pieces of the bar, or nothing where the bar is drawn whole as its belief stands. */
export function barPiecesOf(
  analysis: Analysis,
  eventIndex: number,
  belief: Belief,
  bar: Readonly<{ start: number; end: number }>,
): readonly BarPiece[] | undefined {
  const ranks = keyRanksByPlace(analysis, eventIndex, belief.hypothesis.id);
  if (ranks === undefined) return undefined;
  const onsetOf = (event: number) =>
    analysis.events[event]?.onset ?? analysis.length;
  const pieces = ranks
    .filter((each, index) => !isHidden(each, ranks[index - 1]))
    .map(({ place, rank, likelihood }) => ({
      start: Math.max(bar.start, onsetOf(place.from)),
      end: Math.min(bar.end, onsetOf(place.to)),
      rank,
      likelihood,
    }))
    .filter((piece) => piece.start < piece.end);
  const joined = joinedPieces(pieces);
  const only = joined[0];
  return joined.length === 1 &&
    only?.start === bar.start &&
    only.end === bar.end
    ? undefined
    : joined;
}

/** Whether a stretch beyond the margin follows another, so that the key is struck through only where it first falls beyond. */
function isHidden(rank: RankAtPlace, before: RankAtPlace | undefined): boolean {
  return rank.rank === "SetAside" && before?.rank === "SetAside";
}

/** The pieces with each one that adjoins the one before it and stands the same joined to it. */
function joinedPieces(pieces: readonly BarPiece[]): readonly BarPiece[] {
  const joined: BarPiece[] = [];
  for (const piece of pieces) {
    const last = joined.at(-1);
    if (
      last?.end === piece.start &&
      last.rank === piece.rank &&
      last.likelihood === piece.likelihood
    )
      joined[joined.length - 1] = { ...last, end: piece.end };
    else joined.push(piece);
  }
  return joined;
}
