/**
 * The home key of the way of hearing the passage that the analysis page follows: the key that way begins in, which the tension row measures from.
 * It can change as later music changes how the opening is heard, or when a rival reading of the opening key is chosen.
 */
import {
  type Analysis,
  hypothesisOf,
  rankingsAt,
} from "#state/harmonicAnalysis/analysis.ts";
import { type Belief, liveBeliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import { keyOfName } from "#state/harmonicAnalysis/keyRelation.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { rootFollowed } from "#state/page/harmonicAnalysis/hearing.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysis/interpretations.ts";

/**
 * The key that the way of hearing followed at the event begins in, or undefined before any key is heard.
 * Where the analysis ranks its keys, that way's path through the keys gives it; otherwise it is the earliest key the way takes.
 */
export function homeKeyAt(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): Key | undefined {
  const ranking = rankingsAt(analysis, eventIndex)?.Key;
  if (ranking === undefined)
    return earliestKeyTaken(analysis, eventIndex, chosenId);
  const rootId = rootFollowed(analysis, eventIndex, chosenId);
  const rival = ranking.alternatives.find((each) => each.id === rootId);
  const path =
    rival === undefined
      ? ranking.best
      : pathWithDetour(ranking.best, rival.detour);
  return path
    .map(({ id }) => keyOfName(hypothesisOf(analysis, id)?.label ?? ""))
    .find((key) => key !== undefined);
}

function earliestKeyTaken(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): Key | undefined {
  const members = interpretationFollowed(
    analysis,
    eventIndex,
    chosenId,
  )?.memberIds;
  const keys = liveBeliefsAt(analysis, eventIndex).filter(
    (belief) =>
      members?.has(belief.hypothesis.id) && keyOfBelief(belief) !== undefined,
  );
  const first = keys.reduce<Belief | undefined>(
    (earliest, belief) =>
      earliest === undefined || belief.span.start < earliest.span.start
        ? belief
        : earliest,
    undefined,
  );
  return first && keyOfBelief(first);
}

function keyOfBelief({ hypothesis }: Belief): Key | undefined {
  return hypothesis.layer === "Key" ? keyOfName(hypothesis.label) : undefined;
}
