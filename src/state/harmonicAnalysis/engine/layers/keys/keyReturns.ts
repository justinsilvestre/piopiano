/**
 * How far behind the best labelling a key falls at a segment when the music goes to the key and returns to the key it left.
 * Returning to the key the music left, within the key hindsight, costs nothing, since the listener still holds that key:
 * the established key persists while a close new key rises (Krumhansl and Kessler, "Tracing the Dynamic Changes in Perceived Tonal Organization",
 * Psychological Review 89/4, 1982, p. 358), and listeners still sense a key they have left for about 20 seconds
 * (Farbood, "Memory of a Tonal Center after Modulation", Music Perception 34/1, 2016, pp. 71, 89).
 * A passage in another key that returns before the old key is lost is a tonicization (Kostka, Payne and Almén, Tonal Harmony, 8th ed., pp. 298–299, 312).
 * The key left is the established key: the key of the best labelling where the music leaves it and where it returns.
 * The new key is closely related to the key left, as the keys a passage tonicizes are, or is its parallel key.
 * The passage away must consistently sound notes of the new key's scale that are not in the old key's,
 * since the consistent use of accidentals that distinguish the second key from the first is one of the things that convince a listener of a change of key (p. 299).
 */

import { KEY_COUNT } from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";
import { SECONDS_OF_KEY_HINDSIGHT } from "#state/harmonicAnalysis/engine/ranking/hindsight.ts";

/** The segments weighed at a step, from the earliest whose key is still remembered at the first of them, with what the search found for them. */
export type WeighedWindow = Readonly<{
  /** The earliest segment that begins within the memory of a key left before the first segment weighed. */
  remembered: number;
  /** The first segment weighed. */
  from: number;
  /** The best score of a labelling ending at the segment in each key, for every segment the window has passed and every one weighed. */
  forwardAt: (segment: number) => Float64Array | undefined;
  /** For each complete segment, its score for every key, and the pitch classes sounding in it as a 12-bit mask. */
  scoreRows: readonly Float64Array[];
  pitchClassRows: readonly number[];
  /** What a labelling that stays in each key from the segment before earns at the segment beyond its score, if anything. */
  creditAt: (segment: number) => Float64Array | undefined;
  /** For each segment from the earliest remembered, its score for every key as heard now, and the best score of the rest of the passage after it in each key. */
  scores: readonly Float64Array[];
  backward: readonly Float64Array[];
  /** The score of the best labelling of all. */
  best: number;
  /** The shortfalls of the segments weighed, with every change of key charged. */
  shortfalls: Float32Array;
  secondsAt: (segment: number) => number;
}>;

/**
 * The pitch classes of each key's scale, above its tonic. A major scale has seven (Kostka, Payne and Almén, pp. 6–7).
 * The minor mode is one scale whose sixth and seventh degrees each come in two versions, unaltered and raised,
 * both diatonic to the key (pp. 10–11, 55).
 */
const MAJOR_DEGREES = [0, 2, 4, 5, 7, 9, 11];
const MINOR_DEGREES = [0, 2, 3, 5, 7, 8, 9, 10, 11];

/** For each key index, its scale's pitch classes as a 12-bit mask. */
const SCALES = Array.from({ length: KEY_COUNT }, (_, key) =>
  (key < 12 ? MAJOR_DEGREES : MINOR_DEGREES).reduce(
    (mask, degree) => mask | (1 << ((key + degree) % 12)),
    0,
  ),
);

/**
 * For each key index, the keys a passage may visit and leave while the listener holds the key, as a 24-bit mask.
 * They are the closely related keys: the keys of its diatonic major and minor triads other than its tonic, taken from the natural minor scale
 * in a minor key, which are the triads a secondary dominant can tonicize (Kostka, Payne and Almén, pp. 257, 300–301).
 * Listeners hold such keys beside the established key and move to one as soon as a chord unique to it sounds,
 * while a remote key rises only later and the first key is not kept through the move (Krumhansl and Kessler, pp. 358–360).
 * They also include the parallel key, since moving to it changes the mode and keeps the tonic (Kostka, Payne and Almén, p. 300).
 */
const MAJOR_VISITED = [
  [0, "Minor"],
  [5, "Major"],
  [7, "Major"],
  [2, "Minor"],
  [4, "Minor"],
  [9, "Minor"],
] as const;
const MINOR_VISITED = [
  [0, "Major"],
  [3, "Major"],
  [8, "Major"],
  [10, "Major"],
  [5, "Minor"],
  [7, "Minor"],
] as const;
const KEYS_VISITED = Array.from({ length: KEY_COUNT }, (_, key) =>
  (key < 12 ? MAJOR_VISITED : MINOR_VISITED).reduce(
    (mask, [step, mode]) =>
      mask | (1 << (((key + step) % 12) + (mode === "Minor" ? 12 : 0))),
    0,
  ),
);

/**
 * How many of an excursion's segments with notes in them must sound a note of the new key's scale that is not in the old key's.
 * Kostka, Payne and Almén ask for the consistent use of such accidentals (p. 299); half of the segments is taken as consistent,
 * since the new key's own tonic chord often holds none of them.
 */
const SHARE_MARKED = 0.5;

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
 * within the key hindsight with the return costing nothing, as may the best labelling it is measured against.
 * A key's shortfall changes only where this brings it within the margin, and never rises.
 */
export function shortfallsWithReturns(
  window: WeighedWindow,
  margin: number,
  penalty: number,
): Float32Array {
  const { shortfalls, best } = window;
  const credited = bestWithReturns(window, margin, penalty);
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

function isVisited(key: number, left: number): boolean {
  return ((KEYS_VISITED[left] ?? 0) & (1 << key)) !== 0;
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
 * The best scores of labellings that leave a key, stay in another, and return to the key they left within the key hindsight, the return costing nothing.
 * The key left must be the one the listener holds: the key of the best labelling, with every change charged, where the labelling leaves it and where it returns.
 * A labelling within the margin of the best once its return is free falls behind it by no more than the margin and one change,
 * so it holds only keys that fall that little behind with every change charged, and no other key is followed.
 */
function bestWithReturns(
  window: WeighedWindow,
  margin: number,
  penalty: number,
): Credited {
  const { remembered, scores } = window;
  const credited: Credited = {
    through: new Float64Array(window.shortfalls.length).fill(-Infinity),
    before: -Infinity,
  };
  const isWithinReach = reachFinder(window, margin + penalty);
  const isHeld = reachFinder(window, 0);
  const last = remembered + scores.length - 1;
  for (let back = remembered + 1; back <= last; back++)
    for (let key = 0; key < KEY_COUNT; key++) {
      if (!isWithinReach(back - 1, key)) continue;
      for (let left = 0; left < KEY_COUNT; left++)
        if (isVisited(key, left) && isHeld(back, left))
          creditExcursions(window, credited, {
            key,
            left,
            back,
            reach: { isWithinReach, isHeld, penalty },
          });
    }
  return credited;
}

/** Whether the key falls behind the best labelling by no more than the reach at the segment, with every change charged. */
function reachFinder(
  { remembered, from, forwardAt, backward, best, shortfalls }: WeighedWindow,
  reach: number,
): (segment: number, key: number) => boolean {
  return (segment, key) => {
    const shortfall =
      segment >= from
        ? (shortfalls[(segment - from) * KEY_COUNT + key] ?? Infinity)
        : best -
          (forwardAt(segment)?.[key] ?? -Infinity) -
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
    isHeld: (segment: number, key: number) => boolean;
    penalty: number;
  }>;
}>;

/**
 * Raises the credited scores by the excursions to the key that end at `back` and consistently sound notes of its scale that are not in the key left,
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
    forwardAt,
    scoreRows,
    creditAt,
    pitchClassRows,
    scores,
    backward,
    secondsAt,
  } = window;
  const distinguishing = (SCALES[key] ?? 0) & ~(SCALES[left] ?? 0);
  const returned =
    (scores[back - remembered]?.[left] ?? 0) +
    (backward[back - remembered]?.[left] ?? 0);
  const values: number[] = [];
  let stay = 0;
  let marked = 0;
  let sounding = 0;
  let start = back;
  while (
    start > 1 &&
    isRemembered(secondsAt, start - 1, back) &&
    reach.isWithinReach(start - 1, key)
  ) {
    // The excursion now stays in its key from the new start into the segment after it.
    if (start < back) stay += creditAt(start)?.[key] ?? 0;
    start--;
    stay += scoreRows[start]?.[key] ?? 0;
    const pitchClasses = pitchClassRows[start] ?? 0;
    if (pitchClasses !== 0) sounding++;
    if ((pitchClasses & distinguishing) !== 0) marked++;
    values.push(
      marked > 0 &&
        marked >= sounding * SHARE_MARKED &&
        reach.isHeld(start - 1, left)
        ? (forwardAt(start - 1)?.[left] ?? -Infinity) +
            stay +
            returned -
            reach.penalty
        : -Infinity,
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
