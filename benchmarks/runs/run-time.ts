/**
 * How long a run of the benchmark took, kept in `summary.json` apart from the figures,
 * so that a slowdown of the engine shows at every comparison of two runs.
 */

export type PieceSeconds = Readonly<{ piece: string; seconds: number }>;

/**
 * `threadSeconds` adds up the seconds each piece took on its thread, which stays about the same whatever the number of threads.
 * `wallSeconds` is the time the pieces took together, from the first started to the last finished.
 * `isRescored` says whether saved engine output was scored instead of running the engine.
 */
export type RunTime = Readonly<{
  threads: number;
  wallSeconds: number;
  threadSeconds: number;
  slowest: readonly PieceSeconds[];
  isRescored: boolean;
}>;

const SLOWEST_COUNT = 3;

export function runTimeOf(
  pieces: readonly PieceSeconds[],
  run: Readonly<{ threads: number; wallSeconds: number; isRescored: boolean }>,
): RunTime {
  const slowest = [...pieces]
    .sort((one, other) => other.seconds - one.seconds)
    .slice(0, SLOWEST_COUNT)
    .map((each) => ({ ...each, seconds: Math.round(each.seconds) }));
  return {
    ...run,
    wallSeconds: Math.round(run.wallSeconds),
    threadSeconds: Math.round(
      pieces.reduce((sum, each) => sum + each.seconds, 0),
    ),
    slowest,
  };
}

/** One line on the run time of a run, for the console. */
export const runTimeLine = (runTime: RunTime) =>
  `${runTime.threadSeconds} thread-seconds on ${runTime.threads} threads, ${runTime.wallSeconds} s in all${runTime.isRescored ? " (saved output rescored)" : ""}. Slowest: ${slowestWords(runTime)}.`;

/** How the run time changed between two runs, in one paragraph. */
export function runTimeWords(
  before: RunTime | undefined,
  after: RunTime | undefined,
): string {
  if (before === undefined || after === undefined)
    return `**Run time:** not compared, since the run ${before === undefined ? "before" : "after"} holds no run time.`;
  const change = Math.round(
    ((after.threadSeconds - before.threadSeconds) / before.threadSeconds) * 100,
  );
  const rescored =
    before.isRescored || after.isRescored
      ? " One of the runs rescored saved output, so their times do not compare."
      : "";
  return `**Run time:** ${before.threadSeconds} thread-seconds → ${after.threadSeconds} (${change > 0 ? "+" : ""}${change}%); ${before.wallSeconds} s → ${after.wallSeconds} s in all, on ${before.threads} → ${after.threads} threads. Slowest after: ${slowestWords(after)}.${rescored}`;
}

const slowestWords = (runTime: RunTime) =>
  runTime.slowest.length === 0
    ? "none"
    : runTime.slowest
        .map((each) => `${each.piece} ${each.seconds} s`)
        .join(", ");
