/**
 * Which note carries on the voice of a note whose line leaps away from it. In an arpeggiated texture one line sounds the notes of several voices
 * in turn, and its voice leading is read as if the notes of each chord sounded together (Kostka, Payne & Almén, pp. 115–116; Burstein & Straus, p. 125),
 * so a note left by leap goes on, as a voice, in the next note of the line that lies in its own register.
 * Kostka reads the sixth and seventh degrees of a minor scale in the same way: one left by leap is judged by the note it reaches by step in the end (pp. 55–56).
 * The sources give no limit to how long a note waits. Here it waits until its line moves on by step somewhere else, and to the end of the next measure at most.
 */
import {
  type Heard,
  nextInLine,
} from "#state/harmonicAnalysis/observations/heard.ts";
import { firstEventFrom } from "#state/harmonicAnalysis/observations/heardBetween.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { isStep } from "#state/harmonicAnalysis/observations/pitch.ts";

/** The note that follows a note in its voice, and the event at which the music heard shows it to be that note. */
export type Continuation = Readonly<{ note: ObservedNote; at: number }>;

/**
 * The note that carries on the note's voice, once the music heard shows which it is. Where the next note of the line is a step away or the same note,
 * it is that one. Where the line leaps, it is the first later note of the line a step away or the same, heard before the end of the measure after the note's
 * and before the line moves on by step elsewhere. Failing that, the voice is taken to have leapt with the line.
 */
export function continuationInVoice(
  heard: Heard,
  note: ObservedNote,
): Continuation | undefined {
  const next = nextInLine(heard, note);
  if (next === undefined) return undefined;
  if (isInRegisterOf(note, next)) return { note: next, at: next.eventIndex };
  const deadline = endOfNextMeasure(heard, note);
  let previous = next;
  for (
    let later = nextInLine(heard, previous);
    later !== undefined && later.onset < deadline;
    later = nextInLine(heard, later)
  ) {
    if (isInRegisterOf(note, later))
      return { note: later, at: later.eventIndex };
    if (isStep(previous.midi, later.midi))
      return { note: next, at: later.eventIndex };
    previous = later;
  }
  const expiry = heard.events[firstEventFrom(heard, deadline)];
  return expiry && { note: next, at: expiry.index };
}

function isInRegisterOf(note: ObservedNote, other: ObservedNote): boolean {
  return Math.abs(note.midi - other.midi) <= 2;
}

/** When the measure after the note's own ends, taking it to be as long as the note's. */
function endOfNextMeasure(heard: Heard, note: ObservedNote): number {
  const event = heard.events[note.eventIndex];
  return event === undefined
    ? note.onset
    : event.measureStart + 2 * event.measureLength;
}
