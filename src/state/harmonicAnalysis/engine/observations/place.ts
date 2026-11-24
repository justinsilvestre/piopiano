/** Where an event or note falls, in the words of the screen, such as "measure 3, beat 2½". */
import { beatLengthOf } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import type {
  ObservedEvent,
  ObservedNote,
} from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";

export function placeOf(event: ObservedEvent): string {
  const beat =
    1 + (event.onset - event.measureStart) / beatLengthOf(event.timeSignature);
  return `measure ${event.measureNumber}, beat ${beatText(beat)}`;
}

/** The note's name and where it begins, such as "the D in measure 3, beat 2". */
export function noteAt(
  note: ObservedNote,
  events: readonly ObservedEvent[],
): string {
  const event = events[note.eventIndex];
  return event === undefined
    ? `the ${nameOf(note.spelling)}`
    : `the ${nameOf(note.spelling)} in ${placeOf(event)}`;
}

function beatText(beat: number): string {
  const whole = Math.floor(beat + 1e-6);
  const fraction = beat - whole;
  if (fraction < 1e-6) return String(whole);
  if (Math.abs(fraction - 0.5) < 1e-6) return `${whole}½`;
  return beat.toFixed(2).replace(/0+$/, "");
}
