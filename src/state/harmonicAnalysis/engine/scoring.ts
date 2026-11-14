/**
 * Runs the catalog's detectors over an interpretation, for its score or for the full list of what they found.
 * Most evidence concerns a single span. A closed span's evidence can no longer change, so its total is kept once worked out.
 */
import {
  type Context,
  isClosed,
  segmentEnd,
} from "#state/harmonicAnalysis/engine/context.ts";
import type { Segment } from "#state/harmonicAnalysis/engine/interpretation.ts";
import { detectCadences } from "#state/harmonicAnalysis/patterns/cadenceDetector.ts";
import { detectEmbellishments } from "#state/harmonicAnalysis/patterns/embellishmentDetector.ts";
import { detectHarmony } from "#state/harmonicAnalysis/patterns/harmonyDetector.ts";
import {
  detectKeys,
  detectMelodicMinor,
  detectNumerals,
  detectSignature,
} from "#state/harmonicAnalysis/patterns/keyDetector.ts";
import type {
  Contribution,
  Sink,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

/** Detectors of the evidence about one span, which depends only on the span, the span before it, and the notes within it. */
const segmentDetectors = [detectHarmony, detectKeys, detectNumerals];
/** Detectors of evidence that reaches across spans. */
const passageDetectors = [
  detectSignature,
  detectMelodicMinor,
  detectEmbellishments,
  detectCadences,
];

/** The totals of closed segments, by the event at which each one ends. A segment object always follows a segment with the same chord and key. */
const closedTotals = new WeakMap<Segment, Map<number, number>>();

export function scoreOf(context: Context): number {
  let total = 0;
  const sink: Sink = { add: (finding) => (total += finding.amount) };
  context.interpretation.segments.forEach((segment, index) => {
    total += isClosed(context, index)
      ? closedTotal(context, segment, index)
      : segmentTotal(context, index);
  });
  for (const detect of passageDetectors) detect(context, sink);
  return total;
}

export function contributionsOf(context: Context): readonly Contribution[] {
  const found: Contribution[] = [];
  const sink: Sink = {
    add: (finding, word) =>
      found.push({
        key: finding.key,
        patternId: finding.pattern.id,
        rule: finding.rule,
        amount: finding.amount,
        description: word(),
        ...(finding.expects === undefined ? {} : { expects: finding.expects }),
      }),
  };
  context.interpretation.segments.forEach((_, index) => {
    for (const detect of segmentDetectors) detect(context, index, sink);
  });
  for (const detect of passageDetectors) detect(context, sink);
  return found;
}

function closedTotal(
  context: Context,
  segment: Segment,
  index: number,
): number {
  const end = segmentEnd(context, index);
  const byEnd = closedTotals.get(segment) ?? new Map<number, number>();
  closedTotals.set(segment, byEnd);
  const known = byEnd.get(end);
  if (known !== undefined) return known;
  const total = segmentTotal(context, index);
  byEnd.set(end, total);
  return total;
}

function segmentTotal(context: Context, index: number): number {
  let total = 0;
  const sink: Sink = { add: (finding) => (total += finding.amount) };
  for (const detect of segmentDetectors) detect(context, index, sink);
  return total;
}
