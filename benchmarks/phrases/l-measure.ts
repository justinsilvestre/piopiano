/**
 * McFee, Nieto, Farbood & Bello's L-measure (2017, §3.2.1), which compares two hierarchical segmentations of the same music.
 * The meet of two frames is the deepest level at which they lie in the same segment, counting levels from 1 at the top, or 0 where they never do.
 * A triple (q, i, j) belongs to a hierarchy where q meets i deeper than it meets j. L-recall is the share of the reference's triples the estimate also has,
 * L-precision the share of the estimate's triples the reference also has. Two identical hierarchies score 1. The levels need not refine each other.
 */

/** A hierarchy as each frame's segment at each level, from the top level down: `levels[level][frame]`. */
export type Hierarchy = readonly (readonly number[])[];

/** How many triples the reference has, how many the estimate has, and how many both have. */
export type TripleCounts = Readonly<{
  reference: number;
  estimate: number;
  shared: number;
}>;

/**
 * Counts the triples of two hierarchies over the same frames.
 * Frames that lie in the same segments at every level of both meet every other frame alike, so they are counted together as one cell.
 */
export function tripleCountsOf(
  reference: Hierarchy,
  estimate: Hierarchy,
): TripleCounts {
  const cells = cellsOf([...reference, ...estimate]);
  const depth = reference.length;
  const counts = { reference: 0, estimate: 0, shared: 0 };
  for (const query of cells) {
    const joint = new Map<
      string,
      Readonly<{ r: number; e: number; n: number }>
    >();
    for (const other of cells) {
      const r = meetOf(
        query.segments.slice(0, depth),
        other.segments.slice(0, depth),
      );
      const e = meetOf(
        query.segments.slice(depth),
        other.segments.slice(depth),
      );
      const key = `${r}:${e}`;
      joint.set(key, { r, e, n: (joint.get(key)?.n ?? 0) + other.frames });
    }
    const pairs = [...joint.values()];
    const ordered = (
      isAbove: (
        one: (typeof pairs)[number],
        other: (typeof pairs)[number],
      ) => boolean,
    ) =>
      pairs.reduce(
        (sum, one) =>
          sum +
          pairs.reduce(
            (inner, other) =>
              inner + (isAbove(one, other) ? one.n * other.n : 0),
            0,
          ),
        0,
      ) * query.frames;
    counts.reference += ordered((one, other) => one.r > other.r);
    counts.estimate += ordered((one, other) => one.e > other.e);
    counts.shared += ordered(
      (one, other) => one.r > other.r && one.e > other.e,
    );
  }
  return counts;
}

/** L-precision, L-recall and their harmonic mean, the L-measure; a ratio with no triples to count from is 0. */
export function lScoresOf(counts: TripleCounts): Readonly<{
  precision: number;
  recall: number;
  f: number;
}> {
  const precision = counts.estimate === 0 ? 0 : counts.shared / counts.estimate;
  const recall = counts.reference === 0 ? 0 : counts.shared / counts.reference;
  const f =
    precision + recall === 0
      ? 0
      : (2 * precision * recall) / (precision + recall);
  return { precision, recall, f };
}

type Cell = Readonly<{ segments: readonly number[]; frames: number }>;

function cellsOf(levels: Hierarchy): readonly Cell[] {
  const cells = new Map<string, Cell>();
  const frames = levels[0]?.length ?? 0;
  for (let frame = 0; frame < frames; frame++) {
    const segments = levels.map((level) => level[frame] ?? -1);
    const key = segments.join(",");
    cells.set(key, { segments, frames: (cells.get(key)?.frames ?? 0) + 1 });
  }
  return [...cells.values()];
}

const meetOf = (one: readonly number[], other: readonly number[]) => {
  for (let level = one.length; level > 0; level--)
    if (one[level - 1] === other[level - 1]) return level;
  return 0;
};
