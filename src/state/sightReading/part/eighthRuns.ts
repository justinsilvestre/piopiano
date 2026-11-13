import type { Note, Step } from "#state/score/step.ts";
import type { Strike } from "#state/sightReading/detectEighthRuns.ts";
import * as DetectEighthRuns from "#state/sightReading/detectEighthRuns.ts";
import * as DetectRhythm from "#state/sightReading/detectRhythm.ts";

/**
 * What finding the eighth-note patterns needs from one hand's part of a measure, and from a run of such parts,
 * with the result that `SightReading.DetectEighthRuns` gives for all their steps.
 */

/**
 * The hand's runs of eighth notes inside the measure, in order;
 * whether the last run ends on the measure's last strike, so that the next measure may carry it on;
 * whether the hand strikes in the measure at all;
 * and whether it strikes an eighth note that no run can hold, such as a tied one.
 */
export type EighthRuns = Readonly<{
  runs: readonly Segment[];
  endsInRun: boolean;
  strikes: boolean;
  hasOtherEighth: boolean;
}>;

/** A run inside one measure, as its number of strikes and its first and last strikes. */
export type Segment = Readonly<{
  length: number;
  first: Strike;
  last: Strike;
}>;

export function ofStrikes(strikes: readonly Strike[]): EighthRuns {
  const runs = DetectEighthRuns.runsOf(strikes).flatMap((run) => {
    const segment = segmentOf(run);
    return segment === undefined ? [] : [segment];
  });
  const lastRun = runs[runs.length - 1];
  const lastStrike = strikes[strikes.length - 1];
  return {
    runs,
    endsInRun:
      lastRun !== undefined && lastStrike !== undefined
        ? lastRun.last[0].index === lastStrike[0].index
        : false,
    strikes: strikes.length > 0,
    hasOtherEighth: strikes.some(([step, notes]) =>
      notes.some((note) => isOtherEighth(step, note)),
    ),
  };
}

function isOtherEighth(step: Step, note: Note): boolean {
  return (
    DetectRhythm.hasValue("Eighth", 0, { step, note }) &&
    !DetectEighthRuns.isPlainEighth(step, note)
  );
}

function segmentOf(run: readonly Strike[]): Segment | undefined {
  const first = run[0];
  const last = run[run.length - 1];
  return first === undefined || last === undefined
    ? undefined
    : { length: run.length, first, last };
}

/** What the measures so far hold: whether a finished run of each kind is found, and the run that the last measure ends on, which the next may carry on. */
export type Run = Readonly<{
  inPairs: boolean;
  inFours: boolean;
  open: Readonly<{ length: number; last: Strike }> | undefined;
}>;

export const start = {
  inPairs: false,
  inFours: false,
  open: undefined,
} satisfies Run;

/** Adds the hand's part of the next measure to a run. */
export function add(part: EighthRuns, run: Run): Run {
  const joined = join(part, run);
  const after = {
    ...joined,
    inPairs: joined.inPairs || part.hasOtherEighth,
  };
  return part.endsInRun || !part.strikes ? after : closeOpen(after);
}

function join(part: EighthRuns, run: Run): Run {
  const first = part.runs[0];
  if (run.open !== undefined && first !== undefined) {
    return DetectEighthRuns.isRightAfter(run.open.last, first.first)
      ? withSegments(
          [
            { ...first, length: run.open.length + first.length },
            ...part.runs.slice(1),
          ],
          { ...run, open: undefined },
        )
      : withSegments(part.runs, closeOpen(run));
  }
  return part.strikes ? withSegments(part.runs, closeOpen(run)) : run;
}

/** Judges every segment but the last as finished, and leaves the last open. */
function withSegments(segments: readonly Segment[], run: Run): Run {
  const last = segments[segments.length - 1];
  if (last === undefined) return run;
  let judged = run;
  for (const segment of segments.slice(0, -1)) {
    judged = judge(segment.length, judged);
  }
  return { ...judged, open: { length: last.length, last: last.last } };
}

function closeOpen(run: Run): Run {
  return run.open === undefined
    ? run
    : judge(run.open.length, { ...run, open: undefined });
}

function judge(length: number, run: Run): Run {
  return length >= DetectEighthRuns.minimumRun
    ? { ...run, inFours: true }
    : { ...run, inPairs: true };
}

export function hasInFours(run: Run): boolean {
  return (
    run.inFours ||
    (run.open !== undefined && run.open.length >= DetectEighthRuns.minimumRun)
  );
}

export function hasInPairs(run: Run): boolean {
  return (
    run.inPairs ||
    (run.open !== undefined && run.open.length < DetectEighthRuns.minimumRun)
  );
}
