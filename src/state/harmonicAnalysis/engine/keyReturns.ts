/**
 * How far behind the best labelling a key falls at a segment when the labelling goes to the key and comes back to the key it left
 * while that key is still remembered, counting the return as no change of key.
 * The key established persists while a close new key rises (Krumhansl and Kessler, "Tracing the Dynamic Changes in Perceived Tonal Organization",
 * Psychological Review 89/4, 1982, p. 358), and listeners still hold a key they have left for about 20 seconds
 * (Farbood, "Memory of a Tonal Center after Modulation", Music Perception 34/1, 2016, pp. 71, 89).
 * A passage in another key that returns before the old key is lost is a tonicization (Kostka, Payne and Almén, Tonal Harmony, 8th ed., pp. 298–299, 312),
 * so the return to the old key is not heard as a new change of key.
 */
import { SECONDS_OF_KEY_HINDSIGHT } from "#state/harmonicAnalysis/engine/hindsight.ts";
import { KEY_COUNT } from "#state/harmonicAnalysis/engine/keyProfiles.ts";

/** The segments weighed at a step, from the earliest whose key is still remembered at the first of them, with what the search found for them. */
export type WeighedWindow = Readonly<{
  /** The earliest segment that begins within the memory of a key left before the first segment weighed. */
  remembered: number;
  /** The first segment weighed. */
  from: number;
  /** For each complete segment, the best score of a labelling ending there in each key. */
  forwardRows: readonly Float64Array[];
  /** For each complete segment, its score for every key. */
  scoreRows: readonly Float64Array[];
  /** For each segment from the earliest remembered, its score for every key as heard now, and the best score of the rest of the passage after it in each key. */
  scores: readonly Float64Array[];
  backward: readonly Float64Array[];
  /** The score of the best labelling of all. */
  best: number;
  /** The shortfalls of the segments weighed, with every change of key charged. */
  shortfalls: Float32Array;
  secondsAt: (segment: number) => number;
}>;

/** A shortfall or a span of time this little past its limit is at the limit, since shortfalls are kept to single precision and times are sums of fractions. */
const TOLERANCE = 1e-4;

/** The earliest segment that begins within the memory of a key left before the segment. */
export function earliestRemembered(
  secondsAt: (segment: number) => number,
  segment: number,
): number {
  let earliest = segment;
  while (earliest > 0 && isRemembered(secondsAt, earliest - 1, segment))
    earliest--;
  return earliest;
}

/**
 * The shortfalls of the segments weighed, where the labelling through a key may leave another key for it and return to the key it left
 * within the memory of a key left, charged one change of key, as may the best labelling it is measured against.
 * A key's shortfall changes only where this brings it within the margin, and never rises.
 */
export function shortfallsWithReturns(
  window: WeighedWindow,
  margin: number,
  penalty: number,
): Float32Array {
  const { shortfalls, best } = window;
  const credited = bestWithReturns(window, margin + penalty, penalty);
  let bestCredited = best;
  for (const each of credited.through)
    bestCredited = Math.max(bestCredited, each);
  bestCredited = Math.max(bestCredited, credited.before);
  const result = Float32Array.from(shortfalls);
  for (let at = 0; at < result.length; at++) {
    const shortfall = bestCredited - (credited.through[at] ?? -Infinity);
    if (shortfall <= margin + TOLERANCE && shortfall < (result[at] ?? 0))
      result[at] = Math.max(0, shortfall);
  }
  return result;
}

function isRemembered(
  secondsAt: (segment: number) => number,
  left: number,
  back: number,
): boolean {
  return (
    secondsAt(back) - secondsAt(left) <= SECONDS_OF_KEY_HINDSIGHT + TOLERANCE
  );
}

type Credited = {
  /** For each segment weighed and each key, the best score of a labelling with an excursion to the key over the segment. */
  through: Float64Array;
  /** The best score of a labelling with an excursion that ends before the first segment weighed. */
  before: number;
};

/**
 * The best scores of labellings that leave a key, stay in another, and return to the key they left within its memory, charged one change of key.
 * A labelling within the margin of the best once one change is forgiven falls behind it by no more than the margin and one change,
 * so it holds only keys that fall that little behind with every change charged, and no other key is followed.
 */
function bestWithReturns(
  window: WeighedWindow,
  reach: number,
  penalty: number,
): Credited {
  const { remembered, scores } = window;
  const credited: Credited = {
    through: new Float64Array(window.shortfalls.length).fill(-Infinity),
    before: -Infinity,
  };
  const isWithinReach = reachFinder(window, reach);
  const last = remembered + scores.length - 1;
  for (let back = remembered + 1; back <= last; back++)
    for (let key = 0; key < KEY_COUNT; key++) {
      if (!isWithinReach(back - 1, key)) continue;
      for (let left = 0; left < KEY_COUNT; left++)
        if (left !== key && isWithinReach(back, left))
          creditExcursions(window, credited, {
            key,
            left,
            back,
            reach: { isWithinReach, penalty },
          });
    }
  return credited;
}

/** Whether the key falls behind the best labelling by no more than the reach at the segment, with every change charged. */
function reachFinder(
  { remembered, from, forwardRows, backward, best, shortfalls }: WeighedWindow,
  reach: number,
): (segment: number, key: number) => boolean {
  return (segment, key) => {
    const shortfall =
      segment >= from
        ? (shortfalls[(segment - from) * KEY_COUNT + key] ?? Infinity)
        : best -
          (forwardRows[segment]?.[key] ?? -Infinity) -
          (backward[segment - remembered]?.[key] ?? -Infinity);
    return shortfall <= reach + TOLERANCE;
  };
}

type Excursion = Readonly<{
  key: number;
  left: number;
  /** The segment at which the labelling returns to the key it left. */
  back: number;
  reach: Readonly<{
    isWithinReach: (segment: number, key: number) => boolean;
    penalty: number;
  }>;
}>;

/**
 * Raises the credited scores by the excursions to the key that end at `back`,
 * trying each segment an excursion may begin at, from the latest back to the earliest still within the memory of the key left.
 */
function creditExcursions(
  window: WeighedWindow,
  credited: Credited,
  { key, left, back, reach }: Excursion,
): void {
  const {
    remembered,
    from,
    forwardRows,
    scoreRows,
    scores,
    backward,
    secondsAt,
  } = window;
  const returned =
    (scores[back - remembered]?.[left] ?? 0) +
    (backward[back - remembered]?.[left] ?? 0);
  const values: number[] = [];
  let stay = 0;
  let start = back;
  while (
    start > 1 &&
    isRemembered(secondsAt, start - 1, back) &&
    reach.isWithinReach(start - 1, key)
  ) {
    start--;
    stay += scoreRows[start]?.[key] ?? 0;
    values.push(
      (forwardRows[start - 1]?.[left] ?? -Infinity) +
        stay +
        returned -
        reach.penalty,
    );
  }
  let bestSoFar = -Infinity;
  for (let at = values.length - 1; at >= 0; at--) {
    const segment = back - 1 - at;
    bestSoFar = Math.max(bestSoFar, values[at] ?? -Infinity);
    if (segment < from) {
      credited.before = Math.max(credited.before, bestSoFar);
      continue;
    }
    const index = (segment - from) * KEY_COUNT + key;
    credited.through[index] = Math.max(
      credited.through[index] ?? -Infinity,
      bestSoFar,
    );
  }
}
