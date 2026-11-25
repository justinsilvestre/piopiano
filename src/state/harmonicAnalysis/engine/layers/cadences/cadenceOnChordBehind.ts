import {
  type CadenceHypothesis,
  type Hypothesis,
  restsOnChordBehind,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isTonicBeforeItsSeventh } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindTriadBeforeSeventh.ts";

/**
 * Whether a cadence stands on a chord offered behind another (see `chordsBehind.ts`), so that no phrase may end with it:
 * its goal rests on such a chord, or every chord approaching the goal does.
 * A cadence happens where its dominant resolves to its goal (Caplin, *Cadence*, p. 31), so a cadence that a ranked dominant and a ranked goal make is heard whatever other chord also leads into the goal.
 * A goal that is the tonic triad heard before its seventh (see `behindTriadBeforeSeventh.ts`) does not count:
 * a cadence arrives where the final harmony of its progression first appears (p. 31), so where the tonic triad arrives first and takes its seventh later, as V⁷/IV, the authentic cadence stands at the arrival and V⁷/IV prolongs the tonic after it;
 * only a seventh sounding at the arrival replaces the tonic, as in a deceptive cadence (pp. 153, 533).
 */
export function isCadenceOnChordBehind(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  cadence: CadenceHypothesis,
): boolean {
  const isOnCopy = (id: string) => {
    const ground = hypotheses.get(id);
    return ground !== undefined && restsOnChordBehind(hypotheses, ground);
  };
  const approachIds = cadence.restsOn.slice(0, -1);
  if (approachIds.length > 0 && approachIds.every(isOnCopy)) return true;
  const goal = hypotheses.get(cadence.restsOn.at(-1) ?? "");
  if (goal === undefined || !restsOnChordBehind(hypotheses, goal)) return false;
  return !(
    goal.kind === "Numeral" && isTonicBeforeItsSeventh(hypotheses, goal)
  );
}
