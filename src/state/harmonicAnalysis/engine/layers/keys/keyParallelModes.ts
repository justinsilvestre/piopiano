/**
 * Where the best labelling hears a key, its parallel key, the key of the other mode on the same tonic, stays offered behind it
 * when the best labelling takes the parallel key within the key hindsight before or after.
 * Moving to the parallel key keeps the tonic, so it is a change of mode and not a modulation
 * (Kostka, Payne and Almén, Tonal Harmony, 8th ed., pp. 300, 312; Burstein and Straus, Concise Introduction to Tonal Harmony, pp. 261, 267),
 * and the minor mode may last from a single chord to a whole section of a piece in the major (Burstein and Straus, p. 267).
 * Parallel keys share the tonic, fourth and fifth degrees, the leading tone, and the dominant chord that prepares either tonic,
 * and the major key tends to dominate its parallel minor (Krumhansl and Kessler, "Tracing the Dynamic Changes in Perceived Tonal Organization",
 * Psychological Review 89/4, 1982, pp. 338, 350).
 * Taking the parallel key after the stretch counts only once that later music is heard, through the key hindsight's revision of the stretch.
 */

import { KEY_COUNT } from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";
import { SECONDS_OF_KEY_HINDSIGHT } from "#state/harmonicAnalysis/engine/ranking/hindsight.ts";

/** The best labelling of the segments heard so far: each segment's key on it, and when each segment begins, in seconds. */
export type PreferredKeys = Readonly<{
  /** The first segment weighed at this step. */
  from: number;
  /** How many segments have been heard. */
  count: number;
  preferredAt: (segment: number) => number;
  secondsAt: (segment: number) => number;
}>;

/** A span of time this little past the key hindsight is within it, since times are sums of fractions. */
const TOLERANCE = 1e-4;

/**
 * The shortfalls of the segments weighed, with the parallel key of each segment's preferred key brought within the margin
 * where the best labelling takes that parallel key at a segment that begins within the key hindsight of the segment.
 * A shortfall already within the margin is kept.
 */
export function shortfallsWithParallelModes(
  shortfalls: Float32Array,
  labelling: PreferredKeys,
  margin: number,
): Float32Array {
  const { from, count, preferredAt } = labelling;
  const isNear = nearnessFinder(labelling);
  const result = Float32Array.from(shortfalls);
  for (let segment = from; segment < count; segment++) {
    const parallel = parallelOf(preferredAt(segment));
    const index = (segment - from) * KEY_COUNT + parallel;
    if (isNear(segment, parallel) && (result[index] ?? 0) > margin)
      result[index] = margin;
  }
  return result;
}

/** The key of the other mode on the same tonic: keys 0–11 are major and 12–23 minor. */
function parallelOf(key: number): number {
  return key < 12 ? key + 12 : key - 12;
}

/**
 * Finds whether the best labelling takes a key at a segment that begins within the key hindsight of a segment weighed.
 * Each key's latest segment before, and earliest after, are found in one pass each way.
 */
function nearnessFinder({
  from,
  count,
  preferredAt,
  secondsAt,
}: PreferredKeys): (segment: number, key: number) => boolean {
  const isWithin = (one: number, other: number) =>
    Math.abs(secondsAt(other) - secondsAt(one)) <=
    SECONDS_OF_KEY_HINDSIGHT + TOLERANCE;
  let earliest = from;
  while (earliest > 0 && isWithin(earliest - 1, from)) earliest--;
  const lastBefore = new Int32Array((count - from) * KEY_COUNT).fill(-1);
  const seen = new Int32Array(KEY_COUNT).fill(-1);
  for (let segment = earliest; segment < count; segment++) {
    if (segment >= from) lastBefore.set(seen, (segment - from) * KEY_COUNT);
    seen[preferredAt(segment)] = segment;
  }
  const firstAfter = new Int32Array((count - from) * KEY_COUNT).fill(-1);
  seen.fill(-1);
  for (let segment = count - 1; segment >= from; segment--) {
    firstAfter.set(seen, (segment - from) * KEY_COUNT);
    seen[preferredAt(segment)] = segment;
  }
  return (segment, key) => {
    const at = (segment - from) * KEY_COUNT + key;
    const before = lastBefore[at] ?? -1;
    const after = firstAfter[at] ?? -1;
    return (
      (before >= 0 && isWithin(before, segment)) ||
      (after >= 0 && isWithin(segment, after))
    );
  };
}
