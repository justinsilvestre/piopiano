/**
 * Placing bars in rows: taken in the order given, each bar gets the highest row where it overlaps no bar placed before it.
 * Every span begins and ends where an event begins, or at the end of the passage, so each row's occupancy is kept per event
 * as bits, and the free row for a span is the first bit clear across the events it covers.
 */

import { firstEventFrom } from "#state/page/harmonicAnalysisOnsets.ts";

type Span = Readonly<{ start: number; end: number }>;

const BITS = 32;

/** The row of each span, in the order given, from 0 for the top row. */
export function rowsOf(
  onsets: readonly number[],
  spans: readonly Span[],
): number[] {
  const occupied: number[][] = onsets.map(() => []);
  return spans.map((span) => {
    const first = firstEventFrom(onsets, span.start);
    const last = firstEventFrom(onsets, span.end);
    const taken: number[] = [];
    for (let slot = first; slot < last; slot++)
      (occupied[slot] ?? []).forEach((word, index) => {
        taken[index] = (taken[index] ?? 0) | word;
      });
    const row = firstClear(taken);
    for (let slot = first; slot < last; slot++) {
      const words = occupied[slot] as number[];
      const index = Math.floor(row / BITS);
      words[index] = (words[index] ?? 0) | (1 << (row % BITS));
    }
    return row;
  });
}

function firstClear(words: readonly number[]): number {
  for (let index = 0; ; index++) {
    const word = words[index] ?? 0;
    if (word !== -1)
      for (let bit = 0; bit < BITS; bit++)
        if ((word & (1 << bit)) === 0) return index * BITS + bit;
  }
}
