/**
 * Scores what the app works out for reference pieces against what is known about them.
 * Measures are counted by position from 0.
 */

/** A piece's suggested section starts and the phrase starts that experts marked in it. */
type PhraseResult = { starts: number[]; phraseStarts: number[] };

/** A piece's known key and the key the app found, or null when it found none. */
type KeyResult = { expected: string; found: string | null };

/** The share of suggested section starts, over all pieces, that fall within `tolerance` measures of a phrase start. */
export function precision(results: PhraseResult[], tolerance: number) {
  return shareNear(
    results.map((result) => [result.starts, result.phraseStarts]),
    tolerance,
  );
}

/** The share of phrase starts, over all pieces, that a suggested section starts within `tolerance` measures of. */
export function recall(results: PhraseResult[], tolerance: number) {
  return shareNear(
    results.map((result) => [result.phraseStarts, result.starts]),
    tolerance,
  );
}

/** The shares of pieces whose key the app finds, shows wrongly, or shows none for. */
export function keyShares(results: KeyResult[]) {
  const share = (isCounted: (result: KeyResult) => boolean) =>
    results.filter(isCounted).length / Math.max(results.length, 1);
  return {
    right: share((result) => result.found === result.expected),
    wrong: share(
      (result) => result.found !== null && result.found !== result.expected,
    ),
    none: share((result) => result.found === null),
  };
}

function shareNear(pairs: [number[], number[]][], tolerance: number) {
  const isNear = pairs.flatMap(([positions, others]) =>
    positions.map((position) =>
      others.some((other) => Math.abs(other - position) <= tolerance),
    ),
  );
  return isNear.filter(Boolean).length / Math.max(isNear.length, 1);
}
