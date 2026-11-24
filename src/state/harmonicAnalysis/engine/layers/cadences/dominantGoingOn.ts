/**
 * Half cadences whose dominant does not end a group. For a dominant to be heard as a half cadence's final harmony,
 * the event it supports must be heard as the last of a larger group, so that the next event begins a new one (Caplin, *Cadence*, p. 102).
 * Where the V moves on to further chords within its own beat while the melody goes on without a pause, nothing marks a boundary after it.
 * Reading "within its own beat" as the V's chord ending before the next beat begins is a choice of the analysis, not from the source.
 */

import type { CadenceHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { pausesBefore } from "#state/harmonicAnalysis/engine/layers/phrases/melodicPause.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";

/** Times closer than this, in whole notes, are the same time. */
const TOLERANCE = 1 / 1024;

/**
 * Whether the cadence is a half cadence whose V has moved on to another chord before the next beat, with the melody not pausing where it did.
 * Such a V is not heard as a goal inside a unit that goes on past it.
 */
export function isDominantGoingStraightOn(
  heard: Heard,
  cadence: Pick<CadenceHypothesis, "cadence" | "goalStart" | "goalEnd">,
): boolean {
  const { goalStart, goalEnd } = cadence;
  if (cadence.cadence !== "Half" && cadence.cadence !== "Phrygian")
    return false;
  if (goalEnd === undefined || goalEnd > heard.eventIndex) return false;
  return (
    endsWithinItsBeat(heard, goalStart, goalEnd) &&
    pausesBefore(heard, goalEnd) === false
  );
}

/** Whether the event at the end begins before the beat after the one in which the event at the start falls is over. */
function endsWithinItsBeat(heard: Heard, start: number, end: number): boolean {
  const arrival = heard.events[start];
  const after = heard.events[end];
  if (arrival === undefined || after === undefined) return false;
  const beat = beatLengthOf(arrival.timeSignature);
  const beatsIn = Math.floor(
    (arrival.onset - arrival.measureStart) / beat + TOLERANCE,
  );
  const nextBeat = arrival.measureStart + (beatsIn + 1) * beat;
  return after.onset < nextBeat - TOLERANCE;
}
