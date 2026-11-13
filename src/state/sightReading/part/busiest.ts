/**
 * The busiest stretch of a half note's length, as `SightReading.HandTexture.busiestHalfNote` counts it, found from the strike times of each measure.
 * A stretch starting at a strike counts the strikes from it on that fall before its end, so only the stretches starting in a measure's last half note can reach into the next measures.
 */

/**
 * `inside` is the most strikes in a stretch that starts and ends in the measure, and `reaching` holds the end and the count within the measure of each stretch that may reach past it.
 * `times` are the measure's strike times, in order.
 */
export type Busiest = Readonly<{
  inside: number;
  reaching: readonly (readonly [number, number])[];
  times: readonly number[];
}>;

const halfNote = 0.5;

const tolerance = 1.0e-6;

export function ofTimes(times: readonly number[]): Busiest {
  let last = -Infinity;
  for (const time of times) last = Math.max(last, time);
  const stretches = stretchesOf(times);
  let inside = 0;
  for (const [, count] of stretches) inside = Math.max(inside, count);
  return {
    inside,
    reaching: stretches.filter(([end]) => end > last),
    times,
  };
}

/** For each strike, the end of the stretch starting at it and the strikes from it on before that end. */
function stretchesOf(times: readonly number[]): (readonly [number, number])[] {
  const stretches: (readonly [number, number])[] = [];
  for (let position = 0; position < times.length; position++) {
    const end = (times[position] as number) + halfNote - tolerance;
    stretches.push([end, 1 + countBefore(end, times, position + 1)]);
  }
  return stretches;
}

/** The number of times, from the given position on, that come in a row before the end. */
function countBefore(
  end: number,
  times: readonly number[],
  from: number,
): number {
  let count = 0;
  while (from + count < times.length && (times[from + count] as number) < end) {
    count++;
  }
  return count;
}

/** The busiest stretch of a run of measures so far: the most strikes in a stretch that has ended, and the end and count of each stretch still open. */
export type Run = Readonly<{
  most: number;
  open: readonly (readonly [number, number])[];
}>;

export const start = { most: 0, open: [] } satisfies Run;

/** Adds the next measure's part to a run. */
export function add(part: Busiest, run: Run): Run {
  const count = part.times.length;
  const extended = run.open.map(([end, counted]) => {
    const more = countBefore(end, part.times, 0);
    return [end, counted + more, more === count] as const;
  });
  const closed = extended.filter(([, , isOpen]) => !isOpen);
  let most = Math.max(run.most, part.inside);
  for (const [, counted] of closed) most = Math.max(most, counted);
  const open: (readonly [number, number])[] = [];
  for (const [end, counted, isOpen] of extended) {
    const stillOpen = ifOpen(isOpen, [end, counted] as const);
    if (stillOpen !== undefined) open.push(stillOpen);
  }
  return { most, open: [...open, ...part.reaching] };
}

function ifOpen<T>(isOpen: boolean, value: T): T | undefined {
  return isOpen ? value : undefined;
}

/** The most strikes in any stretch of the run. */
export function most(run: Run): number {
  let result = run.most;
  for (const [, count] of run.open) result = Math.max(result, count);
  return result;
}
