/**
 * Flags a pair of analyses that are probably laid out differently rather than heard differently:
 * agreement on roots too low to be two readings of the same music, or a sudden drop partway through, as a measure missing from one count would cause.
 */
import type { ComparedSpan } from "./analyst-comparison.ts";

/** Below this share of time agreeing on roots, two analyses of one piece are taken to be misaligned. */
const LOWEST_PLAUSIBLE_ROOT_SHARE = 0.4;
/** A drop from at least the first share to at most the second, each side at least the given number of measures long, is taken for a shift. */
const DROP = { before: 0.6, after: 0.3, measures: 8 } as const;

/** Why the pair looks misaligned, in words, or undefined where it does not. */
export function misalignmentOf(
  spans: readonly ComparedSpan[],
): string | undefined {
  const time = sumOf(spans.map((span) => span.end - span.start));
  const root = sumOf(
    spans.map((span) => (span.root ? span.end - span.start : 0)),
  );
  if (time === 0) return "no time in common";
  if (root / time < LOWEST_PLAUSIBLE_ROOT_SHARE)
    return `roots agree for only ${percent(root / time)} of the time`;
  return dropOf(rootShareByMeasure(spans));
}

/** The point at which the share of roots agreeing drops furthest, where the drop is as large as `DROP` asks. */
function dropOf(
  shares: readonly Readonly<{ measure: number; share: number }>[],
): string | undefined {
  let found: string | undefined;
  let largest = 0;
  for (
    let split = DROP.measures;
    split <= shares.length - DROP.measures;
    split++
  ) {
    const before = meanOf(shares.slice(0, split).map((each) => each.share));
    const after = meanOf(shares.slice(split).map((each) => each.share));
    if (
      before >= DROP.before &&
      after <= DROP.after &&
      before - after > largest
    ) {
      largest = before - after;
      found = `roots agree for ${percent(before)} of the measures before m${shares[split]?.measure} and ${percent(after)} from there on`;
    }
  }
  return found;
}

function rootShareByMeasure(spans: readonly ComparedSpan[]) {
  const byMeasure = new Map<number, { time: number; root: number }>();
  for (const span of spans) {
    const kept = byMeasure.get(span.measure) ?? { time: 0, root: 0 };
    const time = span.end - span.start;
    byMeasure.set(span.measure, {
      time: kept.time + time,
      root: kept.root + (span.root ? time : 0),
    });
  }
  return [...byMeasure]
    .sort(([one], [other]) => one - other)
    .map(([measure, each]) => ({ measure, share: each.root / each.time }));
}

const sumOf = (values: readonly number[]) =>
  values.reduce((sum, each) => sum + each, 0);

const meanOf = (values: readonly number[]) =>
  values.length === 0 ? 0 : sumOf(values) / values.length;

const percent = (share: number) => `${(share * 100).toFixed(0)}%`;
