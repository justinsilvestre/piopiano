/** Says whether a piece's two expert analyses can be compared, as the analyst benchmark judges them. */
import type { Piece } from "./analyst-pieces.ts";

/** Why the two analyses of the piece cannot be counted, or undefined where they can. */
export function pairProblemOf(
  piece: Piece,
  files: readonly string[],
): string | undefined {
  const isThesePair = (given: readonly string[]) =>
    given.length === files.length &&
    files.every((file) => given.includes(file));
  const pair = piece.pairs.find((each) => isThesePair(each.files));
  if (pair !== undefined)
    return pair.misalignment === undefined
      ? undefined
      : `the two analyses look misaligned with each other: ${pair.misalignment}`;
  const leftOut = piece.leftOut.find((each) => isThesePair(each.files));
  return leftOut === undefined
    ? "the analyst benchmark does not compare these two analyses"
    : `the two analyses are not independent: ${leftOut.reason}`;
}
