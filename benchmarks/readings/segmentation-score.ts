/**
 * Compares where two analyses change chord, whatever chords they name: the directional Hamming distance between two segmentations
 * of the music, as Micchi, Kosta, Medeot & Chanquion (ISMIR 2021, p. 447) use it to score over- and under-segmentation.
 */

/** A stretch of the music, in whole notes, with the chord an analysis names over it. */
export type Segment = Readonly<{ start: number; end: number; chord: string }>;

/**
 * The time compared, in whole notes, and two directional distances, in whole notes:
 * `overSegmentation` is the reference's time that falls outside the estimated segment covering most of each reference segment,
 * which grows as the estimate divides the music more finely, and `underSegmentation` the same the other way round.
 */
export type SegmentationScore = Readonly<{
  time: number;
  overSegmentation: number;
  underSegmentation: number;
}>;

export const NO_SEGMENTATION_SCORE: SegmentationScore = {
  time: 0,
  overSegmentation: 0,
  underSegmentation: 0,
};

/** The stretches cut to the span, with neighbouring stretches of the same chord joined into one segment. */
export function segmentsOf(
  stretches: readonly Segment[],
  span: Readonly<{ start: number; end: number }>,
): readonly Segment[] {
  const segments: Segment[] = [];
  for (const each of stretches) {
    const start = Math.max(each.start, span.start);
    const end = Math.min(each.end, span.end);
    if (end <= start) continue;
    const last = segments.at(-1);
    if (last !== undefined && last.chord === each.chord && last.end === start)
      segments[segments.length - 1] = { ...last, end };
    else segments.push({ start, end, chord: each.chord });
  }
  return segments;
}

/** For each reference segment, its time outside the estimated segment that overlaps it most, summed over the reference. */
export function directionalHammingDistance(
  reference: readonly Segment[],
  estimated: readonly Segment[],
): number {
  let distance = 0;
  for (const segment of reference) {
    let most = 0;
    for (const other of estimated)
      most = Math.max(
        most,
        Math.min(segment.end, other.end) - Math.max(segment.start, other.start),
      );
    distance += segment.end - segment.start - most;
  }
  return distance;
}

export function segmentationScoreOf(
  reference: readonly Segment[],
  estimated: readonly Segment[],
): SegmentationScore {
  return {
    time: reference.reduce((sum, each) => sum + each.end - each.start, 0),
    overSegmentation: directionalHammingDistance(reference, estimated),
    underSegmentation: directionalHammingDistance(estimated, reference),
  };
}

export function summedSegmentationScores(
  all: readonly SegmentationScore[],
): SegmentationScore {
  return all.reduce(
    (sum, each) => ({
      time: sum.time + each.time,
      overSegmentation: sum.overSegmentation + each.overSegmentation,
      underSegmentation: sum.underSegmentation + each.underSegmentation,
    }),
    NO_SEGMENTATION_SCORE,
  );
}
