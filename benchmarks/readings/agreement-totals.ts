/** Totals of how far the likeliest way of hearing agrees with an expert's labels, by time. */
import type { LabelAgreement } from "./label-agreement.ts";

/**
 * Times in whole notes: the labels' time, and how much of it the likeliest way of hearing has the expert's key, root, chord
 * (root and triad quality, a cadential six-four agreeing in either reading), and chord with the same member in the bass.
 * `inversionOf` is the time over which the bass is compared: the labels whose figure settles it.
 */
export type Totals = Readonly<{
  time: number;
  key: number;
  root: number;
  chord: number;
  inversion: number;
  inversionOf: number;
}>;

const NOTHING: Totals = {
  time: 0,
  key: 0,
  root: 0,
  chord: 0,
  inversion: 0,
  inversionOf: 0,
};

export function totalsOf(agreements: readonly LabelAgreement[]): Totals {
  return summed(
    agreements.map(({ overTime }) => ({
      time: overTime.time,
      key: overTime.keyTime,
      root: overTime.rootTime,
      chord: overTime.chordTime,
      inversion: overTime.inversionTime,
      inversionOf: overTime.inversionOfTime,
    })),
  );
}

export function summed(totals: readonly Totals[]): Totals {
  return totals.reduce(
    (sum, each) => ({
      time: sum.time + each.time,
      key: sum.key + each.key,
      root: sum.root + each.root,
      chord: sum.chord + each.chord,
      inversion: sum.inversion + each.inversion,
      inversionOf: sum.inversionOf + each.inversionOf,
    }),
    NOTHING,
  );
}
