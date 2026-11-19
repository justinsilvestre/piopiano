/** How a hypothesis on the screen needs the hypotheses it rests on, by the same rule the engine follows (see `groundGroupsOf`). */
import {
  type Analysis,
  groundIdsAt,
  hypothesisOf,
} from "#state/harmonicAnalysis/analysis.ts";
import { groundGroupsOf } from "#state/harmonicAnalysis/engine/dependence.ts";
import type { Hypothesis as EngineHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";

/**
 * The ids of what the hypothesis rests on after the event, in groups: it needs one of every group.
 * Where the analysis was worked out by the engine, the groups are the engine's, as for a cadential six-four, which needs its six-four
 * and any one of the dominants that resolve it. A written analysis groups them by the hypothesis's dependence alone.
 */
export function groundGroupsAt(
  analysis: Analysis,
  eventIndex: number,
  id: string,
): readonly (readonly string[])[] {
  const grounds = groundIdsAt(analysis, eventIndex, id);
  const event = Math.min(eventIndex, analysis.events.length - 1);
  const held = (each: string) => engineHypothesisAt(analysis, event, each);
  const hypothesis = held(id);
  const engineGrounds = grounds.flatMap((each) => held(each) ?? []);
  if (hypothesis === undefined || engineGrounds.length < grounds.length)
    return writtenGroupsOf(analysis, id, grounds);
  return groundGroupsOf(hypothesis, engineGrounds).map((group) =>
    group.map((each) => each.id),
  );
}

/** The hypothesis as the engine held it after the event, where the engine worked out the analysis. */
export function engineHypothesisAt(
  analysis: Analysis,
  event: number,
  id: string,
): EngineHypothesis | undefined {
  const { record, snapshots } = analysis;
  if (record !== undefined) return record.engineHypothesisAt(id, event);
  return snapshots?.[event]?.hypotheses.get(id);
}

/** The groups of a written analysis: each ground alone, all of them together, or none, as the hypothesis needs all, any or none of them. */
function writtenGroupsOf(
  analysis: Analysis,
  id: string,
  grounds: readonly string[],
): readonly (readonly string[])[] {
  switch (hypothesisOf(analysis, id)?.dependence ?? "All") {
    case "All":
      return grounds.map((each) => [each]);
    case "Any":
      return grounds.length === 0 ? [] : [grounds];
    case "Suggested":
      return [];
  }
}
