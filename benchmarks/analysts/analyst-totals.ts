/** Totals of how far two experts agree, by time: over a pair of analyses, over several pairs, and measure by measure. */
import type { ComparedSpan, Disagreement } from "./analyst-comparison.ts";

/**
 * Times in whole notes: the time compared, and the time on which the analyses agree on key, root, root and triad quality,
 * root and triad quality with the cadential six-four counted as agreeing, and inversion (out of the time where both figures settle it),
 * with the time of each kind of disagreement.
 */
export type PairTotals = Readonly<{
  time: number;
  key: number;
  root: number;
  chord: number;
  chordWithSixFour: number;
  inversion: number;
  inversionOf: number;
  disagreements: Readonly<Record<Disagreement, number>>;
}>;

/** The time compared in a measure, and the time in it on which the analyses agree on the key and on the chord. */
export type MeasureStability = Readonly<{
  measure: number;
  time: number;
  key: number;
  chord: number;
}>;

const NO_DISAGREEMENT: Record<Disagreement, number> = {
  KeyOnly: 0,
  Subdivision: 0,
  CadentialSixFour: 0,
  Other: 0,
};

const NOTHING: PairTotals = {
  time: 0,
  key: 0,
  root: 0,
  chord: 0,
  chordWithSixFour: 0,
  inversion: 0,
  inversionOf: 0,
  disagreements: NO_DISAGREEMENT,
};

export function pairTotalsOf(spans: readonly ComparedSpan[]): PairTotals {
  return summedPairTotals(spans.map(spanTotalsOf));
}

export function summedPairTotals(totals: readonly PairTotals[]): PairTotals {
  return totals.reduce(
    (sum, each) => ({
      time: sum.time + each.time,
      key: sum.key + each.key,
      root: sum.root + each.root,
      chord: sum.chord + each.chord,
      chordWithSixFour: sum.chordWithSixFour + each.chordWithSixFour,
      inversion: sum.inversion + each.inversion,
      inversionOf: sum.inversionOf + each.inversionOf,
      disagreements: {
        KeyOnly: sum.disagreements.KeyOnly + each.disagreements.KeyOnly,
        Subdivision:
          sum.disagreements.Subdivision + each.disagreements.Subdivision,
        CadentialSixFour:
          sum.disagreements.CadentialSixFour +
          each.disagreements.CadentialSixFour,
        Other: sum.disagreements.Other + each.disagreements.Other,
      },
    }),
    NOTHING,
  );
}

/** Each measure's stability over the spans of every pair given, in order of measure. */
export function stabilityByMeasure(
  spans: readonly ComparedSpan[],
): readonly MeasureStability[] {
  const byMeasure = new Map<number, MeasureStability>();
  for (const span of spans) {
    const time = span.end - span.start;
    const kept = byMeasure.get(span.measure);
    byMeasure.set(span.measure, {
      measure: span.measure,
      time: (kept?.time ?? 0) + time,
      key: (kept?.key ?? 0) + (span.key ? time : 0),
      chord: (kept?.chord ?? 0) + (span.chord ? time : 0),
    });
  }
  return [...byMeasure.values()].sort(
    (one, other) => one.measure - other.measure,
  );
}

function spanTotalsOf(span: ComparedSpan): PairTotals {
  const time = span.end - span.start;
  const timeIf = (isMet: boolean) => (isMet ? time : 0);
  return {
    time,
    key: timeIf(span.key),
    root: timeIf(span.root),
    chord: timeIf(span.chord),
    chordWithSixFour: timeIf(
      span.chord || span.disagreement === "CadentialSixFour",
    ),
    inversion: timeIf(span.inversion === true),
    inversionOf: timeIf(span.inversion !== undefined),
    disagreements:
      span.disagreement === undefined
        ? NO_DISAGREEMENT
        : { ...NO_DISAGREEMENT, [span.disagreement]: time },
  };
}
