/** A horizontal extent, in OSMD units from the left of the line. */
type Span = Readonly<{ left: number; right: number }>;

/**
 * A stretch of consecutive measures of a single line of music, which is drawn or removed as a whole.
 * `left` and `right` are where its measures begin and end. It draws every object whose right edge lies after `fromX`, up to and including `toX`,
 * so that the stretches of a line draw each object exactly once, including those beyond the first or last measure.
 */
export type LineChunk = Span & Readonly<{ fromX: number; toX: number }>;

/** Groups the measures of a line, given in order, into stretches of `size` measures. */
export function lineChunksOf(
  measures: readonly Span[],
  size: number,
): LineChunk[] {
  const chunks: LineChunk[] = [];
  for (let start = 0; start < measures.length; start += size) {
    const members = measures.slice(start, start + size);
    const left = members[0]?.left ?? 0;
    const right = members.at(-1)?.right ?? left;
    const fromX = chunks.at(-1)?.toX ?? Number.NEGATIVE_INFINITY;
    const isLast = start + size >= measures.length;
    // OSMD's own drawing in stretches nudges the bounds past the edge, so that an object ending on it is drawn by the stretch it ends.
    const toX = isLast ? Number.POSITIVE_INFINITY : right + 1e-4;
    chunks.push({ left, right, fromX, toX });
  }
  return chunks.length > 0
    ? chunks
    : [
        {
          left: 0,
          right: 0,
          fromX: Number.NEGATIVE_INFINITY,
          toX: Number.POSITIVE_INFINITY,
        },
      ];
}

/** The positions of the stretches that reach into the extent. */
export function chunksWithin(
  chunks: readonly LineChunk[],
  extent: Span,
): number[] {
  return chunks.flatMap((chunk, index) =>
    chunk.right >= extent.left && chunk.left <= extent.right ? [index] : [],
  );
}
