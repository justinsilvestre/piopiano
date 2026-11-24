/** Words for what begins at a moment of a passage, describing the notes without interpreting them. */

import type {
  Observations,
  ObservedNote,
} from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  letterIndexOf,
  nameOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";

const DISTANCE_NAMES = [
  "a step",
  "a third",
  "a fourth",
  "a fifth",
  "a sixth",
  "a seventh",
] as const;
const OCTAVES_APART = [
  "",
  "an octave",
  "two octaves",
  "three octaves",
] as const;

/**
 * The sentence saying which notes begin at the given event, how they move from the notes before them, and which earlier notes are still held.
 * One past the last event, it says that the music has stopped.
 */
export function heardInWords(
  observations: Observations,
  eventIndex: number,
): string {
  if (eventIndex >= observations.events.length) return "The last notes stop.";
  const struck = struckNotes(observations, eventIndex);
  if (struck.length === 0) return "Nothing new begins.";
  const held = heldWords(observations, eventIndex);
  return `${struckWords(observations, struck)}${held}.`;
}

function struckNotes(
  observations: Observations,
  eventIndex: number,
): readonly ObservedNote[] {
  const ids = observations.events[eventIndex]?.struckIds ?? [];
  return ids.flatMap((id) => observations.notes[id] ?? []);
}

function struckWords(
  observations: Observations,
  struck: readonly ObservedNote[],
): string {
  const rightNotes = inHand(struck, "RightHand");
  const leftNotes = inHand(struck, "LeftHand");
  const [rightNote, leftNote] = [rightNotes[0], leftNotes[0]];
  if (
    rightNote &&
    leftNote &&
    rightNotes.length === 1 &&
    leftNotes.length === 1 &&
    nameOf(rightNote.spelling) === nameOf(leftNote.spelling)
  ) {
    return bothHandsWords(observations, rightNote, leftNote);
  }
  return [
    handWords(observations, rightNotes, "right"),
    handWords(observations, leftNotes, "left"),
  ]
    .filter((words) => words !== "")
    .join(", and ");
}

function inHand(
  notes: readonly ObservedNote[],
  hand: ObservedNote["hand"],
): readonly ObservedNote[] {
  return notes.filter((note) => note.hand === hand).sort(byPitch);
}

function handWords(
  observations: Observations,
  notes: readonly ObservedNote[],
  handName: string,
): string {
  const [only] = notes;
  if (notes.length === 0 || !only) return "";
  if (notes.length > 1) {
    return `${listOf(notes.map(nameOfNote))} in the ${handName} hand`;
  }
  const motion = motionOf(observations, only);
  const name = nameOfNote(only);
  if (motion === undefined) return `${name} in the ${handName} hand`;
  if (motion === "again") return `${name} again in the ${handName} hand`;
  return `${name} in the ${handName} hand, ${motion}`;
}

function bothHandsWords(
  observations: Observations,
  rightNote: ObservedNote,
  leftNote: ObservedNote,
): string {
  const apart = OCTAVES_APART[Math.abs(rightNote.midi - leftNote.midi) / 12];
  const together = `${nameOfNote(rightNote)} in both hands`;
  const base = apart ? `${together}, ${apart} apart` : together;
  const clauses = [
    movedClause(observations, rightNote, "right"),
    movedClause(observations, leftNote, "left"),
  ].filter((clause) => clause !== "");
  return clauses.length === 0 ? base : `${base}: ${clauses.join(", ")}`;
}

function movedClause(
  observations: Observations,
  note: ObservedNote,
  handName: string,
): string {
  const motion = motionOf(observations, note);
  if (motion === undefined || motion === "again") return "";
  return `the ${handName} hand ${motion}`;
}

function motionOf(
  observations: Observations,
  note: ObservedNote,
): string | undefined {
  const beforeId = observations.previousInPart.get(note.id);
  const before =
    beforeId === undefined ? undefined : observations.notes[beforeId];
  if (!before) return undefined;
  if (before.midi === note.midi) return "again";
  const direction = note.midi > before.midi ? "above" : "below";
  const letters = Math.abs(diatonicPosition(note) - diatonicPosition(before));
  return `${distanceWords(letters)} ${direction} the ${nameOfNote(before)}`;
}

function distanceWords(letters: number): string {
  if (letters === 0) return "a half step";
  if (letters === 7) return "an octave";
  if (letters > 7) return "more than an octave";
  return DISTANCE_NAMES[letters - 1] ?? "";
}

function diatonicPosition(note: ObservedNote): number {
  const octave = Math.floor((note.midi - note.spelling.alter) / 12);
  return letterIndexOf(note.spelling) + 7 * octave;
}

function heldWords(observations: Observations, eventIndex: number): string {
  const event = observations.events[eventIndex];
  const struckIds = new Set(event?.struckIds);
  const names = (event?.soundingIds ?? [])
    .filter((id) => !struckIds.has(id))
    .flatMap((id) => observations.notes[id] ?? [])
    .sort(byPitch)
    .map(nameOfNote);
  const distinct = [...new Set(names)];
  if (distinct.length === 0) return "";
  const verb = distinct.length === 1 ? "is" : "are";
  return `, while ${listOf(distinct)} ${verb} still held`;
}

function listOf(names: readonly string[]): string {
  const last = names.at(-1);
  if (names.length < 2) return last ?? "";
  return `${names.slice(0, -1).join(", ")} and ${last}`;
}

const byPitch = (note: ObservedNote, other: ObservedNote) =>
  note.midi - other.midi;

const nameOfNote = (note: ObservedNote) => nameOf(note.spelling);
