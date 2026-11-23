/**
 * Accented dissonances that delay a chord's tones: suspensions, appoggiaturas, and accented passing and neighbour tones (Burstein & Straus, *Concise Introduction to Tonal Harmony*, p. 291).
 * Kostka, Payne & Almén's table of nonchord tones (p. 186) names them by how they are approached and left:
 * the suspension is approached by the same tone and left by step down, the appoggiatura approached by leap and left by step,
 * and passing and neighbour tones approached and left by step.
 * The retardation, approached by the same tone and left by step up, is not among the tones Burstein & Straus name, so `resolutionOf` leaves it out.
 * Kostka, Payne & Almén say most of what holds for the suspension holds for the retardation too, and that it is common at Classical cadences,
 * usually the leading tone rising to the tonic, where the tonic chord begins with its bass (p. 198), so `delayingResolutionOf` takes it in.
 */
import {
  type Heard,
  nextInLine,
  previousInLine,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { isStep } from "#state/harmonicAnalysis/observations/pitch.ts";

/**
 * The note a note sounding at the beat given moves to, where the note is one of those accented dissonances: the next note in its line, a step away,
 * and a step down where the note is held over the beat or struck again at the same pitch, as a suspension is.
 * A note struck at the beat with no note before it in its line is approached in no way the table names, so it resolves nowhere.
 */
export function resolutionOf(
  heard: Heard,
  note: ObservedNote,
  beat: number,
): ObservedNote | undefined {
  const after = delayingResolutionOf(heard, note, beat);
  return after !== undefined && isRetardation(heard, note, beat, after)
    ? undefined
    : after;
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

/** The note a note sounding at the beat given moves to, where the note is one of those accented dissonances or a retardation. */
export function delayingResolutionOf(
  heard: Heard,
  note: ObservedNote,
  beat: number,
): ObservedNote | undefined {
  const after = nextInLine(heard, note);
  if (after === undefined || !isStep(note.midi, after.midi)) return undefined;
  const approach = previousInLine(heard, note);
  const isHeldOver = note.eventIndex < beat;
  return isHeldOver || approach !== undefined ? after : undefined;
}
