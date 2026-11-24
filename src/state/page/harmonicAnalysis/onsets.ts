import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";

/** The onset of each event of the analysis, in order, worked out once per analysis. */
export function onsetsOf(analysis: Analysis): readonly number[] {
  const known = onsetsByAnalysis.get(analysis);
  if (known) return known;
  const onsets = analysis.events.map((event) => event.onset);
  onsetsByAnalysis.set(analysis, onsets);
  return onsets;
}

const onsetsByAnalysis = new WeakMap<Analysis, readonly number[]>();

/** The index of the first event beginning at or after the time, or the number of events if none does. */
export function firstEventFrom(
  onsets: readonly number[],
  time: number,
): number {
  let low = 0;
  let high = onsets.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((onsets[middle] ?? 0) < time - TOLERANCE) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Times are multiples of small note values, so anything closer than this is the same time. */
const TOLERANCE = 1 / 1024;
