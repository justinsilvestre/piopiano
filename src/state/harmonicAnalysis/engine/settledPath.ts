/** The part of a best path before the start of the engine's hindsight, kept as it stood when the music passed the horizon, and joined to the part after. */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";

/** The path's segments before the event, the one across it cut at the event. */
export function clippedBefore(
  path: readonly Segment[],
  event: number,
): readonly Segment[] {
  return path.flatMap((segment) =>
    segment.from >= event
      ? []
      : [segment.to > event ? { ...segment, to: event } : segment],
  );
}

/** The earlier path followed by the later one, a hypothesis taken on from one into the other given as one segment. */
export function joinedPaths(
  earlier: readonly Segment[],
  later: readonly Segment[],
): readonly Segment[] {
  const last = earlier.at(-1);
  const [first, ...rest] = later;
  if (last === undefined || first === undefined) return [...earlier, ...later];
  return last.id === first.id && last.to === first.from
    ? [...earlier.slice(0, -1), { ...last, to: first.to }, ...rest]
    : [...earlier, ...later];
}
