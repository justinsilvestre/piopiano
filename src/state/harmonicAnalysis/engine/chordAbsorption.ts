/**
 * Chords that only repeat part of a chord heard in full. Notes that all belong to a chord still open, with all its members heard, open no other chord.
 * A chord heard with a member missing is closed once a chord heard in full begins where it does, lasts as long, and holds each of its notes.
 * Schultz et al. (2018) drop such a dyad where a chord beside it contains it.
 */
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/observations/heard.ts";
import {
  chordId,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

export const absorbedCondition =
  "Every note it was heard from belongs to a chord heard in full over the same music.";

/** The live chords that a chord heard in full absorbs, closed. */
export function absorbedChords(
  heard: Heard,
  chords: readonly ChordHypothesis[],
): readonly ChordHypothesis[] {
  const full = chords.filter((each) => isLive(each) && each.fit === 1);
  return chords
    .filter(
      (each) =>
        isLive(each) && full.some((other) => isAbsorbedBy(heard, each, other)),
    )
    .map((each) => ({
      ...each,
      status: "Closed",
      reasons: [
        {
          condition: absorbedCondition,
          isMet: false,
          isFinding: true,
          noteIds: [],
        },
      ],
    }));
}

/** Whether the first chord has a member missing and the second, heard in full from the same event for at least as long, holds each of its notes. */
export function isAbsorbedBy(
  heard: Heard,
  chord: ChordHypothesis,
  full: ChordHypothesis,
): boolean {
  return (
    isLive(full) &&
    full.start === chord.start &&
    (full.end === undefined ||
      (chord.end !== undefined && full.end >= chord.end)) &&
    holdsNotesOf(heard, chord, full)
  );
}

/** Whether the first chord would be heard only from notes of the second, a chord still open with all its members heard. */
export function repeatsPartOf(
  heard: Heard,
  chord: ChordHypothesis,
  open: ChordHypothesis,
): boolean {
  return (
    open.status === "Open" &&
    open.start <= chord.start &&
    holdsNotesOf(heard, chord, open)
  );
}

function holdsNotesOf(
  heard: Heard,
  chord: ChordHypothesis,
  full: ChordHypothesis,
): boolean {
  if (chord.fit === 1 || full.fit < 1) return false;
  if (chordId(chord.chord) === chordId(full.chord)) return false;
  const members = pitchClassesOf(full.chord);
  return chord.memberIds.every((id) => {
    const note = noteOf(heard, id);
    return note !== undefined && members.includes(note.pitchClass);
  });
}
