import type { Segment } from "#state/harmonicAnalysis/analysis.ts";

const NONE: readonly Segment[] = [];

/**
 * Finds the segments of a path that hold an event, in the path's order, by looking the event up rather than reading the whole path.
 * A path whose segments are not spans of whole events is read whole at each lookup.
 */
export function segmentsByEvent(
  path: readonly Segment[],
): (event: number) => readonly Segment[] {
  const first = Math.min(...path.map((segment) => segment.from));
  const isIndexable = path.every(
    (segment) => Number.isInteger(segment.from) && Number.isInteger(segment.to),
  );
  if (!isIndexable)
    return (event) =>
      path.filter((segment) => segment.from <= event && event < segment.to);
  const byEvent: Segment[][] = [];
  for (const segment of path)
    for (let event = segment.from; event < segment.to; event++) {
      const held = byEvent[event - first] ?? [];
      held.push(segment);
      byEvent[event - first] = held;
    }
  return (event) => byEvent[event - first] ?? NONE;
}
