/**
 * The best path through a hypothesis off the best path mostly follows the best path, so it is kept as the one stretch where it parts from it.
 * This keeps a ranking's size in proportion to what differs, rather than to the length of the music for every rival.
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";

/** A path as the best path's first `keptBefore` segments, then segments of its own, then the best path's segments from `rejoinsAt` on. */
export type Detour = Readonly<{
  keptBefore: number;
  own: readonly Segment[];
  rejoinsAt: number;
}>;

/** The detour that gives the path from the best path. */
export function detourOf(
  best: readonly Segment[],
  path: readonly Segment[],
): Detour {
  const most = Math.min(best.length, path.length);
  let before = 0;
  while (before < most && isSame(best[before], path[before])) before++;
  let after = 0;
  while (
    after < most - before &&
    isSame(best[best.length - 1 - after], path[path.length - 1 - after])
  )
    after++;
  return {
    keptBefore: before,
    own: path.slice(before, path.length - after),
    rejoinsAt: best.length - after,
  };
}

/** The path the detour gives from the best path. */
export function pathWithDetour(
  best: readonly Segment[],
  { keptBefore, own, rejoinsAt }: Detour,
): readonly Segment[] {
  return [...best.slice(0, keptBefore), ...own, ...best.slice(rejoinsAt)];
}

function isSame(one: Segment | undefined, other: Segment | undefined) {
  return (
    one !== undefined &&
    other !== undefined &&
    one.id === other.id &&
    one.from === other.from &&
    one.to === other.to
  );
}
