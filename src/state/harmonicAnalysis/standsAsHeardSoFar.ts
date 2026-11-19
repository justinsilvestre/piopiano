/** Whether a progression stands as far as the interpretation takes its chords, while the chords after those are still being weighed. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { engineHypothesisAt } from "#state/harmonicAnalysis/groundGroups.ts";

/**
 * Whether the engine's progression stands as heard so far: the numerals the interpretation takes (those `holds` admits) run from its tonic
 * through at least one of another function, and the numerals after them are still being weighed: each changed at the event,
 * or the last of them is still sounding, as when the music has just moved to a new chord whose reading the best path has not settled.
 */
export function standsAsHeardSoFar(
  analysis: Analysis,
  eventIndex: number,
  id: string,
  holds: (ground: string) => boolean,
): boolean {
  const event = Math.min(eventIndex, analysis.events.length - 1);
  const progression = engineHypothesisAt(analysis, event, id);
  if (progression?.kind !== "Progression") return false;
  const numerals = progression.restsOn;
  const heardCount = numerals.findIndex((each) => !holds(each));
  if (heardCount < 0) return false;
  const waiting = numerals.slice(heardCount);
  return (
    numerals
      .slice(0, heardCount)
      .some((each) => !isTonic(analysis, event, each)) &&
    !waiting.some(holds) &&
    areWeighed(analysis, event, waiting)
  );
}

function isTonic(analysis: Analysis, event: number, id: string): boolean {
  const numeral = engineHypothesisAt(analysis, event, id);
  return numeral?.kind === "Numeral" && numeral.harmonicFunction === "Tonic";
}

/** Whether every numeral given changed at the event, or the last of them is still sounding. */
function areWeighed(
  analysis: Analysis,
  event: number,
  numerals: readonly string[],
): boolean {
  const revised = new Set(
    analysis.events[event]?.revisions.map((each) => each.hypothesisId),
  );
  const last = engineHypothesisAt(analysis, event, numerals.at(-1) ?? "");
  return (
    numerals.every((each) => revised.has(each)) ||
    (last !== undefined && last.end === undefined)
  );
}
