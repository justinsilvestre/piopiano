/**
 * Whether the analysis screen draws a hypothesis's bar when its cursor is at an event, worked out with the screen's own functions:
 * the screen follows the most likely interpretation there, and in its rows of chords and of numerals and functions it draws only
 * what goes with that interpretation (see `alongsideFilter`), while its other rows draw every hypothesis shown there.
 * Nothing is chosen by the user.
 */
import {
  type Analysis,
  hypothesisOf,
} from "#state/harmonicAnalysis/analysis.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import { mostLikelyInterpretationAt } from "#state/harmonicAnalysis/interpretation.ts";
import { alongsideFilter } from "#state/page/harmonicAnalysisBarsShown.ts";

/** A test of whether the screen, at the event, draws the hypothesis with the id alongside the interpretation it follows, worked out once it is first asked. */
export function screenShowsAt(
  analysis: Analysis,
  event: number,
): (id: string) => boolean {
  let isAlongside: ((belief: Belief) => boolean) | undefined;
  return (id) => {
    const hypothesis = hypothesisOf(analysis, id);
    if (hypothesis === undefined) return false;
    isAlongside ??= alongsideFilter(
      analysis,
      event,
      mostLikelyInterpretationAt(analysis, event)?.memberIds,
      undefined,
    );
    return isAlongside({ hypothesis } as Belief);
  };
}
