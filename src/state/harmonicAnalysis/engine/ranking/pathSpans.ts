/**
 * Which hypotheses a path can be in, take up, or leave at each event, for the path tables of `pathShortfall.ts`.
 * Hypotheses are referred to by their index among the stages, and each list is in that order.
 */
import {
  isLeftAt,
  type Stage,
} from "#state/harmonicAnalysis/engine/ranking/pathStage.ts";

export type PathSpans = Readonly<{
  /** The first event the tables cover; the lists below hold nothing before it. */
  first: number;
  /** For each stage, the last event of its span up to the latest event. It comes before the stage's start where the span is empty. */
  lasts: readonly number[];
  /** By event, the stages whose spans include it. */
  active: readonly (readonly number[])[];
  /** By event, the stages that begin there and whose spans are not empty. */
  starting: readonly (readonly number[])[];
  /** By event, the stages that a path in them at the event before may leave for another at this event. */
  leaving: readonly (readonly number[])[];
}>;

export function pathSpansOf(
  stages: readonly Stage[],
  latest: number,
  first = 0,
): PathSpans {
  const lists = () => {
    const found: number[][] = [];
    for (let event = first; event <= latest; event += 1) found[event] = [];
    return found;
  };
  const spans = { active: lists(), starting: lists(), leaving: lists() };
  const lasts = stages.map((stage) => lastOf(stage, latest));
  stages.forEach((stage, index) => {
    const last = lasts[index] ?? -1;
    // A hypothesis can end at the event it begins at, as a key does when a change of key away from it is placed at its first event.
    // No path can be in it then, so it is neither taken up nor left.
    if (last < stage.start || last < first) return;
    for (let event = Math.max(stage.start, first); event <= last; event += 1)
      spans.active[event]?.push(index);
    if (stage.start >= first) spans.starting[stage.start]?.push(index);
    // A path can leave the stage only at the event after one it is in, so no event past the one after its span is a place to leave it.
    for (
      let event = Math.max(stage.start, first) + 1;
      event <= latest;
      event += 1
    )
      if (isLeftAt(stage, event)) spans.leaving[event]?.push(index);
      else if (event > last + 1) break;
  });
  return { first, lasts, ...spans };
}

/** The last event of the stage's span up to the latest event. */
function lastOf(stage: Stage, latest: number): number {
  return stage.end === undefined ? latest : Math.min(stage.end, latest + 1) - 1;
}
