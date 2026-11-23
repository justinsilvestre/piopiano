/**
 * The end of the music in an analysis the engine worked out: one more step after the last note, at the time the last note stops,
 * which shows the analysis as heard once the music has stopped.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";

/** Whether the event is the end of the music rather than a note or chord. */
export function isEndOf(analysis: Analysis, eventIndex: number): boolean {
  return analysis.events[eventIndex]?.isEnd === true;
}

/** How many notes and chords the analysis has worked out so far, leaving out the end of the music. */
export function noteEventCountOf(analysis: Analysis): number {
  const count = analysis.events.length;
  return isEndOf(analysis, count - 1) ? count - 1 : count;
}
