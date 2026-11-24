/**
 * Chords that only repeat part of a chord heard in full. Notes that all belong to a chord still open, with all its members heard, open no other chord,
 * unless a new bass note is struck with them on the beat: harmony changes most often on the beat, the bass a chord stands on is judged by its metric placement
 * (Kostka, Payne & Almén, pp. 134, 149), and a cadential six-four goes on to a root-position dominant over the same bass (Burstein & Straus, pp. 224–25).
 * A chord heard with a member missing is closed once a chord heard in full begins where it does, lasts as long, and holds each of its notes,
 * where that chord's members are all heard within its first beat. Schultz et al. (2018) drop such a dyad where a chord beside it contains it.
 * A member heard only later leaves both readings to the ranking, where a chord heard in part is weighed by how near its root lies
 * to the chord before (Temperley, 2001, p. 152). A triad heard with its root is not closed so
 * by a chord whose root is not among its notes: an incomplete triad almost always leaves out its fifth rather than its root,
 * and notes without the other chord's root are heard as the root-position triad they form (Kostka, Payne & Almén, p. 121).
 */
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  bassAt,
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import type { ObservedEvent } from "#state/harmonicAnalysis/engine/observations/observations.ts";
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
  // Only a chord heard in full that begins where a chord does can absorb it.
  const fullByStart = new Map<number, ChordHypothesis[]>();
  for (const each of chords)
    if (isLive(each) && each.fit === 1)
      fullByStart.set(each.start, [
        ...(fullByStart.get(each.start) ?? []),
        each,
      ]);
  return chords
    .filter(
      (each) =>
        isLive(each) &&
        (fullByStart.get(each.start) ?? []).some((other) =>
          isAbsorbedBy(heard, each, other),
        ),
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
    holdsNotesOf(heard, chord, full) &&
    isHeardInFullWithinFirstBeat(heard, full) &&
    !isHeardWithOwnRootOnly(heard, chord, full)
  );
}

/** Whether each member of the chord is among the notes it is heard from that begin within a beat of where it begins. */
function isHeardInFullWithinFirstBeat(
  heard: Heard,
  chord: ChordHypothesis,
): boolean {
  const start = heard.events[chord.start];
  if (start === undefined) return false;
  const until = start.onset + beatLengthOf(start.timeSignature) - TOLERANCE;
  const early = new Set(
    chord.memberIds.flatMap((id) => {
      const note = noteOf(heard, id);
      return note !== undefined && note.onset < until ? [note.pitchClass] : [];
    }),
  );
  return pitchClassesOf(chord.chord).every((each) => early.has(each));
}

/** A difference in time this small, in whole notes, is no difference. */
const TOLERANCE = 1e-9;

/** Whether the chord's notes hold its own root but not the root of the other chord. */
function isHeardWithOwnRootOnly(
  heard: Heard,
  chord: ChordHypothesis,
  other: ChordHypothesis,
): boolean {
  const pitchClasses = chord.memberIds.map(
    (id) => noteOf(heard, id)?.pitchClass,
  );
  return (
    pitchClasses.includes(pitchClassesOf(chord.chord)[0]) &&
    !pitchClasses.includes(pitchClassesOf(other.chord)[0])
  );
}

/**
 * Whether the first chord would be heard only from notes of the second, a chord still open with all its members heard,
 * and does not begin with a new bass note struck on the beat.
 */
export function repeatsPartOf(
  heard: Heard,
  chord: ChordHypothesis,
  open: ChordHypothesis,
): boolean {
  return (
    open.status === "Open" &&
    open.start <= chord.start &&
    !isNewBassOnBeat(heard, chord.start, open.start) &&
    holdsNotesOf(heard, chord, open)
  );
}

/** Whether a bass note struck at the event, on a beat, differs in pitch class from the bass where the open chord began. */
function isNewBassOnBeat(
  heard: Heard,
  eventIndex: number,
  openStart: number,
): boolean {
  const bass = bassAt(heard, eventIndex);
  const event = heard.events[eventIndex];
  return (
    bass !== undefined &&
    event !== undefined &&
    bass.eventIndex === eventIndex &&
    isOnBeat(event) &&
    bass.pitchClass !== bassAt(heard, openStart)?.pitchClass
  );
}

function isOnBeat(event: ObservedEvent): boolean {
  const beats =
    (event.onset - event.measureStart) / beatLengthOf(event.timeSignature);
  return Math.abs(beats - Math.round(beats)) < 1e-6;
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
