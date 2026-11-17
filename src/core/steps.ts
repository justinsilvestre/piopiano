/**
 * Work done a step at a time, so that a long computation can be spread over turns between other work.
 * Each step yields, and the work returns its result once done.
 */
export type Steps<T, Yielded = void> = Generator<Yielded, T, undefined>;

/** Runs the steps to their end, all at once, and gives what they return. */
export function finished<T>(steps: Steps<T, unknown>): T {
  for (;;) {
    const next = steps.next();
    if (next.done === true) return next.value;
  }
}
