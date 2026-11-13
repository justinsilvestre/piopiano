/**
 * A random number generator that gives the same numbers for the same seed as elm/random 1.0.0, the generator the app used before,
 * so that choices made from stored seeds do not change.
 */

/** The state of the random number generator. */
export type Seed = readonly [state: number, increment: number];

/** Produces a value from a seed, and the seed to use next. */
export type Generator<T> = (seed: Seed) => [T, Seed];

function next([state, increment]: Seed): Seed {
  return [(state * 1664525 + increment) >>> 0, increment];
}

function peel([state]: Seed): number {
  const word = ((state >>> ((state >>> 28) + 4)) ^ state) * 277803737;
  return ((word >>> 22) ^ word) >>> 0;
}

export function initialSeed(x: number): Seed {
  const [state1, increment] = next([0, 1013904223]);
  return next([(state1 + x) >>> 0, increment]);
}

export function step<T>(generator: Generator<T>, seed: Seed): [T, Seed] {
  return generator(seed);
}

/** A whole number from `a` to `b`, both included. */
export function int(a: number, b: number): Generator<number> {
  return (seed0) => {
    const [lo, hi] = a < b ? [a, b] : [b, a];
    const range = hi - lo + 1;
    if (((range - 1) & range) === 0)
      return [(((range - 1) & peel(seed0)) >>> 0) + lo, next(seed0)];
    const threshold = ((-range >>> 0) % range) >>> 0;
    let seed = seed0;
    for (;;) {
      const x = peel(seed);
      const seedN = next(seed);
      if (x >= threshold) return [(x % range) + lo, seedN];
      seed = seedN;
    }
  };
}

/** A number from `a` to `b`. */
export function float(a: number, b: number): Generator<number> {
  return (seed0) => {
    const seed1 = next(seed0);
    const range = Math.abs(b - a);
    const lo = (peel(seed1) & 0x03ffffff) * 1.0;
    const hi = (peel(seed0) & 0x07ffffff) * 1.0;
    const value = (hi * 134217728.0 + lo) / 9007199254740992.0;
    return [value * range + a, next(seed1)];
  };
}

export function map<A, B>(
  change: (a: A) => B,
  generator: Generator<A>,
): Generator<B> {
  return (seed) => {
    const [value, seedN] = generator(seed);
    return [change(value), seedN];
  };
}

/** `n` values, in the reverse of the order they were generated in, so that the numbers match those of the generator the app used before. */
export function list<T>(n: number, generator: Generator<T>): Generator<T[]> {
  return (seed0) => {
    const values: T[] = [];
    let seed = seed0;
    for (let count = n; count >= 1; count--) {
      const [value, seedN] = generator(seed);
      values.unshift(value);
      seed = seedN;
    }
    return [values, seed];
  };
}

/** One of the values, each equally likely. */
export function uniform<T>(first: T, others: readonly T[]): Generator<T> {
  return weighted(
    [1, first],
    others.map((value) => [1, value] as const),
  );
}

export function weighted<T>(
  first: readonly [number, T],
  others: readonly (readonly [number, T])[],
): Generator<T> {
  const total =
    Math.abs(first[0]) +
    others.reduce((sum, [weight]) => sum + Math.abs(weight), 0);
  return map(
    (countdown) => byWeight(first, others, countdown),
    float(0, total),
  );
}

function byWeight<T>(
  first: readonly [number, T],
  others: readonly (readonly [number, T])[],
  countdown: number,
): T {
  let [weight, value] = first;
  let remaining = countdown;
  for (const other of others) {
    if (remaining <= Math.abs(weight)) return value;
    remaining -= Math.abs(weight);
    [weight, value] = other;
  }
  return value;
}
