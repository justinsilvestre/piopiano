/** Temperley's key search over a whole passage at once, written plainly, to check the windowed search against. */
import { KEY_COUNT } from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";

/** The preferred key of each segment, and for each segment the 24 shortfalls of the best labelling through each key, one segment after another. */
export type KeyAnalysis = Readonly<{
  preferred: Int8Array;
  shortfall: Float32Array;
}>;

/**
 * Labels every segment by dynamic programming over all of them, with a backward pass for the shortfalls.
 * A labelling that stays in a key from one segment to the next earns that segment's credit for the key, if it has one.
 */
export function analyseKeys(
  scores: readonly Float64Array[],
  penalty: number,
  credits: readonly (Float64Array | undefined)[] = [],
): KeyAnalysis {
  const count = scores.length;
  const forward = scores.map(() => new Float64Array(KEY_COUNT));
  const from = scores.map(() => new Int8Array(KEY_COUNT));
  for (let s = 0; s < count; s++) {
    const own = scores[s] as Float64Array;
    const here = forward[s] as Float64Array;
    if (s === 0) {
      here.set(own);
      continue;
    }
    const before = forward[s - 1] as Float64Array;
    const bestBefore = argmax(before);
    const switched = (before[bestBefore] as number) - penalty;
    for (let key = 0; key < KEY_COUNT; key++) {
      const stay = (before[key] as number) + (credits[s]?.[key] ?? 0);
      const isStay = stay >= switched;
      here[key] = (own[key] as number) + (isStay ? stay : switched);
      (from[s] as Int8Array)[key] = isStay ? key : bestBefore;
    }
  }
  const backward = scores.map(() => new Float64Array(KEY_COUNT));
  for (let s = count - 2; s >= 0; s--) {
    const after = backward[s + 1] as Float64Array;
    const next = scores[s + 1] as Float64Array;
    let bestNext = -Infinity;
    for (let key = 0; key < KEY_COUNT; key++)
      bestNext = Math.max(
        bestNext,
        (next[key] as number) + (after[key] as number),
      );
    const here = backward[s] as Float64Array;
    for (let key = 0; key < KEY_COUNT; key++)
      here[key] = Math.max(
        (next[key] as number) +
          (after[key] as number) +
          (credits[s + 1]?.[key] ?? 0),
        bestNext - penalty,
      );
  }
  const preferred = new Int8Array(count);
  const shortfall = new Float32Array(count * KEY_COUNT);
  if (count === 0) return { preferred, shortfall };
  const last = forward[count - 1] as Float64Array;
  let key = argmax(last);
  const best = last[key] as number;
  for (let s = count - 1; s >= 0; s--) {
    preferred[s] = key;
    key = (from[s] as Int8Array)[key] as number;
  }
  for (let s = 0; s < count; s++) {
    const f = forward[s] as Float64Array;
    const b = backward[s] as Float64Array;
    for (let k = 0; k < KEY_COUNT; k++)
      shortfall[s * KEY_COUNT + k] =
        best - ((f[k] as number) + (b[k] as number));
  }
  return { preferred, shortfall };
}

function argmax(values: Float64Array): number {
  let best = 0;
  for (let index = 1; index < values.length; index++)
    if ((values[index] as number) > (values[best] as number)) best = index;
  return best;
}
