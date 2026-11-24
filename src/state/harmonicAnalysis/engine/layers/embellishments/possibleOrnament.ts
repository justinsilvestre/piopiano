/**
 * Whether a note has shown itself to be a possible ornament: the next note in its line lies a step or half step away and follows it within a beat.
 * A note outside a chord is heard as an ornament when a note a step away closely follows it (Temperley, 2001, pp. 151–52, after Bharucha's anchoring),
 * and embellishing tones are told apart by how they are left (Kostka, Payne & Almén, p. 186).
 * Such a note may still be a member of the chord it sounds in, but it does not show by itself which chord that is.
 * Until its line goes on, a note is not known to be one.
 */
import {
  type Heard,
  nextInLine,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { isStep } from "#state/harmonicAnalysis/engine/observations/pitch.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

export function isPossibleOrnament(heard: Heard, note: ObservedNote): boolean {
  const next = nextInLine(heard, note);
  const beat = heard.events[note.eventIndex]?.beatLength ?? 0;
  return (
    next !== undefined &&
    isStep(note.midi, next.midi) &&
    next.onset - note.onset < beat + TOLERANCE
  );
}
