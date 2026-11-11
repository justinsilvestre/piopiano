/** A built-in piece as a sample is chosen from: its grade, when it has one, and the size of its score file. */
export type SampleCandidate = {
  pieceId: string;
  grade: number | undefined;
  size: number;
};

/**
 * Chooses up to `count` pieces that represent the library: the same pieces every time for the same library, spread
 * evenly over the grades, and within each grade over the score sizes, with more short pieces than long ones so that
 * the sample is quick to analyse. Pieces without a grade form a group of their own.
 */
export function samplePieceIds(
  pieces: SampleCandidate[],
  count: number,
): string[] {
  const groups = groupByGrade(pieces);
  const quotas = shareOut(
    Math.min(count, pieces.length),
    groups.map((group) => group.length),
  );
  return groups.flatMap((group, position) =>
    spreadTowardsStart(group.length, quotas[position] ?? 0).map(
      (index) => group[index]?.pieceId ?? "",
    ),
  );
}

/** Groups the pieces by grade, from the lowest grade to the highest, each group from the smallest score up. */
function groupByGrade(pieces: SampleCandidate[]): SampleCandidate[][] {
  const bySize = [...pieces].sort(
    (a, b) => a.size - b.size || a.pieceId.localeCompare(b.pieceId),
  );
  const grades = [...new Set(pieces.map((piece) => piece.grade))].sort(
    (a, b) => (a ?? Number.POSITIVE_INFINITY) - (b ?? Number.POSITIVE_INFINITY),
  );
  return grades.map((grade) => bySize.filter((piece) => piece.grade === grade));
}

/** Shares `count` out over groups of the given sizes, one at a time in turn, skipping groups that are used up. */
function shareOut(count: number, sizes: number[]): number[] {
  const quotas = sizes.map(() => 0);
  for (let given = 0; given < count; ) {
    for (let group = 0; group < sizes.length && given < count; group++) {
      if ((quotas[group] ?? 0) >= (sizes[group] ?? 0)) continue;
      quotas[group] = (quotas[group] ?? 0) + 1;
      given++;
    }
  }
  return quotas;
}

/**
 * Chooses `count` distinct indices below `length`, spread over the whole range but closer together near its start.
 * The indices grow with the square of their rank.
 */
function spreadTowardsStart(length: number, count: number): number[] {
  const indices: number[] = [];
  for (let rank = 0; rank < count; rank++) {
    const spread = Math.floor(length * (rank / count) ** 2);
    indices.push(Math.max(spread, (indices.at(-1) ?? -1) + 1));
  }
  return indices;
}
