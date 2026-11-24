/**
 * Which note carries on the voice of a note whose line leaps away from it. In an arpeggiated texture one line sounds the notes of several voices in turn.
 * Kostka reduces such a texture to chords to make its voice leading easier to follow (Kostka, Payne & Almén, pp. 115–116),
 * and Burstein finds its harmony by imagining the notes played together (Burstein & Straus, p. 125).
 * Neither says where a note left by leap goes on. The analysis takes it to go on, as a voice, in the next note of the line a step away from it or on the same pitch,
 * as it would in the reduction.
 * Kostka reads the sixth and seventh degrees of a minor scale in the same way: one left by leap is judged by the note it reaches by step in the end (pp. 55–56).
 * A note waits for its voice only within its reach (see `Reach`), and until its line moves on by step somewhere else. Past its reach, it lapses unanswered.
 */
import {
  type Heard,
  nextInLine,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { isStep } from "#state/harmonicAnalysis/engine/observations/pitch.ts";

/** How long a note that waits for its resolution may wait: the first event past its reach, undefined until the reach is heard to pass. */
export type Reach = Readonly<{ end: number | undefined }>;

/** The reach of a note while it has not passed. */
export const OPEN_REACH: Reach = { end: undefined };

/**
 * What the note's voice did with it, once the music heard shows it: the note that carries the voice on, and the event that shows it to be that note,
 * or the event at which the note lapsed, its reach over with no note of its voice to answer it.
 */
export type Continuation =
  | Readonly<{ kind: "Note"; note: ObservedNote; at: number }>
  | Readonly<{ kind: "Lapse"; at: number }>;

/** Whether the event lies within the reach. */
export function isWithinReach(reach: Reach, event: number): boolean {
  return reach.end === undefined || event < reach.end;
}

/**
 * The note that carries on the note's voice, once the music heard shows which it is. Where the next note of the line is a step away or the same note,
 * it is that one. Where the line leaps, it is the first later note of the line a step away or the same, heard before the line moves on by step elsewhere.
 * Failing that, by the end of the reach, the voice is taken to have leapt with the line. Where the line has no note within the reach, the note lapses.
 */
export function continuationInVoice(
  heard: Heard,
  note: ObservedNote,
  reach: Reach,
): Continuation | undefined {
  const next = nextInLine(heard, note);
  if (next === undefined || !isWithinReach(reach, next.eventIndex))
    return lapseOf(heard, reach);
  if (isInRegisterOf(note, next)) return answered(next, next.eventIndex);
  let previous = next;
  for (
    let later = nextInLine(heard, previous);
    later !== undefined && isWithinReach(reach, later.eventIndex);
    later = nextInLine(heard, later)
  ) {
    if (isInRegisterOf(note, later)) return answered(later, later.eventIndex);
    if (isStep(previous.midi, later.midi))
      return answered(next, later.eventIndex);
    previous = later;
  }
  return isReachOver(heard, reach) && reach.end !== undefined
    ? answered(next, reach.end)
    : undefined;
}

/** The next note of the line, where it comes within the reach, or the event at which the note lapses where it does not. */
export function nextInLineWithin(
  heard: Heard,
  note: ObservedNote,
  reach: Reach,
): Continuation | undefined {
  const next = nextInLine(heard, note);
  return next !== undefined && isWithinReach(reach, next.eventIndex)
    ? answered(next, next.eventIndex)
    : lapseOf(heard, reach);
}

function answered(note: ObservedNote, at: number): Continuation {
  return { kind: "Note", note, at };
}

function lapseOf(heard: Heard, reach: Reach): Continuation | undefined {
  return isReachOver(heard, reach) && reach.end !== undefined
    ? { kind: "Lapse", at: reach.end }
    : undefined;
}

/** Whether every note that could answer within the reach has been heard. */
function isReachOver(heard: Heard, reach: Reach): boolean {
  return reach.end !== undefined && heard.eventIndex >= reach.end;
}

function isInRegisterOf(note: ObservedNote, other: ObservedNote): boolean {
  return Math.abs(note.midi - other.midi) <= 2;
}
