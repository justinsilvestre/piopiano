import {
  type CadenceHypothesis,
  type Hypothesis,
  restsOnChordBehind,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isTonicBeforeItsSeventh } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindTriadBeforeSeventh.ts";

/**
 * Whether a cadence rests on a chord offered behind another (see `chordsBehind.ts`), so that no phrase may end with it,
 * leaving out a goal that is the tonic triad heard before its seventh (see `behindTriadBeforeSeventh.ts`), approached by chords the chord layer weighs.
 * A cadence arrives where the final harmony of its progression first appears (Caplin, *Cadence*, p. 31).
 * So where the tonic triad arrives first and takes its seventh later, as V⁷/IV, the authentic cadence stands at the arrival and V⁷/IV prolongs the tonic after it;
 * only a seventh sounding at the arrival replaces the tonic, as in a deceptive cadence (pp. 153, 533).
 */
export function isCadenceOnChordBehind(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  cadence: CadenceHypothesis,
): boolean {
  if (!restsOnChordBehind(hypotheses, cadence)) return false;
  const goal = hypotheses.get(cadence.restsOn.at(-1) ?? "");
  const isGoalTonicBeforeSeventh =
    goal?.kind === "Numeral" && isTonicBeforeItsSeventh(hypotheses, goal);
  return (
    !isGoalTonicBeforeSeventh ||
    cadence.restsOn.slice(0, -1).some((id) => {
      const ground = hypotheses.get(id);
      return ground !== undefined && restsOnChordBehind(hypotheses, ground);
    })
  );
}
