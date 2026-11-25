/**
 * Where a chord stops holding in the notes alone, from a given event on: at the first note struck there or later
 * that is neither one of its members nor a passing or neighbour tone off the beat between members.
 * A passing tone fills the space between two different chord tones, approached and left by step in the same direction,
 * and a neighbour tone leaves a chord tone by step and returns to it (Burstein & Straus, p. 129; Kostka, Payne & Almén, p. 186).
 * Ornamental dissonances are heard most readily on weak beats (Temperley, 2001, pp. 153–54),
 * so asking for a note between beats keeps out the accented ones, which are more easily heard as members of another chord; that limit is a choice of the analysis.
 * A note outside the chord whose line has not yet gone on ends the chord where it is struck, until the next note of its line shows it a decoration.
 */
import {
  type Heard,
  nextInLine,
  previousInLine,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { BEAT_WEIGHT } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  type Chord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { roleInLine } from "#state/harmonicAnalysis/patterns/embellishment.ts";

/** The event, from the one given on, at which the chord stops holding, or undefined where it holds up to the latest event. */
export function endThroughDecorations(
  heard: Heard,
  chord: Chord,
  from: number,
): number | undefined {
  const members = pitchClassesOf(chord);
  const isMember = (note: ObservedNote | undefined) =>
    note !== undefined && members.includes(note.pitchClass);
  return heard.notes.find(
    (note) =>
      note.eventIndex >= from &&
      !isMember(note) &&
      !isDecorationBetweenMembers(heard, note, isMember),
  )?.eventIndex;
}

function isDecorationBetweenMembers(
  heard: Heard,
  note: ObservedNote,
  isMember: (note: ObservedNote | undefined) => boolean,
): boolean {
  const before = previousInLine(heard, note);
  const after = nextInLine(heard, note);
  if (before === undefined || after === undefined) return false;
  const role = roleInLine(before.midi, note.midi, after.midi);
  return (
    (heard.events[note.eventIndex]?.metricWeight ?? BEAT_WEIGHT) <
      BEAT_WEIGHT &&
    isMember(before) &&
    isMember(after) &&
    (role === "Passing" || role === "Neighbor")
  );
}
