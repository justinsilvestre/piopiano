/**
 * Dissonances that delay a chord's tones.
 * Burstein & Straus name suspensions, appoggiaturas, and accented passing and neighbour tones (*Concise Introduction to Tonal Harmony*, p. 291).
 * Kostka, Payne & Almén's table of nonchord tones (p. 186) names them by how they are approached and left:
 * the suspension is approached by the same tone and left by step down, the appoggiatura approached by leap and left by step,
 * and passing and neighbour tones approached and left by step.
 * The retardation, approached by the same tone and left by step up, is not among the tones Burstein & Straus name, so `resolutionOf` leaves it out.
 * Kostka, Payne & Almén say most of what holds for the suspension holds for the retardation too, and that it is common at Classical cadences,
 * usually the leading tone rising to the tonic, where the tonic chord begins with its bass (p. 198), so `delayingResolutionOf` takes it in.
 * Temperley lets a dissonance be ornamental where it is closely followed by a note a step away, whether or not a step leads to it,
 * which takes in unprepared neighbours and appoggiaturas (*Cognition*, p. 153), so `delayingResolutionOf` asks nothing of how the note is approached.
 */
import {
  type Heard,
  nextInLine,
  previousInLine,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { continuationInVoice } from "#state/harmonicAnalysis/engine/observations/impliedVoice.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { isStep } from "#state/harmonicAnalysis/engine/observations/pitch.ts";

/**
 * The note a note sounding at the beat given moves to, where the note is one of the accented dissonances Burstein & Straus name:
 * the next note in its line, a step away, and a step down where the note is held over the beat or struck again at the same pitch, as a suspension is.
 * A note struck at the beat with no note before it in its line is approached in no way the table names, so it resolves nowhere.
 */
export function resolutionOf(
  heard: Heard,
  note: ObservedNote,
  beat: number,
): ObservedNote | undefined {
  const after = nextInLine(heard, note);
  if (after === undefined || !isStep(note.midi, after.midi)) return undefined;
  const approach = previousInLine(heard, note);
  const isHeldOver = note.eventIndex < beat;
  if (!isHeldOver && approach === undefined) return undefined;
  return isRetardation(heard, note, beat, after) ? undefined : after;
}

/**
 * The note that carries on a note's voice a step away, heard at or before the event given, where the note delays a chord's tone.
 * The voice is read as the decoration rules read a note's departure: where its line leaps away, it goes on in the next note of the line in its register (see `impliedVoice.ts`).
 */
export function delayingResolutionOf(
  heard: Heard,
  note: ObservedNote,
  until: number,
): ObservedNote | undefined {
  const found = continuationInVoice(heard, note, { end: until + 1 });
  return found?.kind === "Note" &&
    found.note.eventIndex <= until &&
    isStep(note.midi, found.note.midi)
    ? found.note
    : undefined;
}

/** Whether a note sounding at the beat given, moving to the note given, is a retardation: held over the beat or struck again at the same pitch, and left by step up. */
export function isRetardation(
  heard: Heard,
  note: ObservedNote,
  beat: number,
  after: ObservedNote,
): boolean {
  const isSameTone =
    note.eventIndex < beat || previousInLine(heard, note)?.midi === note.midi;
  return isSameTone && after.midi > note.midi;
}
