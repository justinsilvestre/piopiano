/**
 * The dominant seventh chord behind the triad of its upper notes: where the chord the ranking prefers is a triad whose notes heard are all upper members of a dominant seventh chord,
 * its seventh among them, and the seventh chord's root has sounded within the triad's span, the seventh chord is offered behind the triad (see `chordsBehind.ts`).
 * Where the triad is heard from only two of its notes, the root may instead be that of the chord heard just before it.
 * The seventh of a V⁷ may come in by any of four figures, as a suspension, a passing tone, a neighbour or an appoggiatura (Kostka, Payne & Almén, p. 220),
 * so it may arrive on its own after the rest of the chord, as the seventh over a V just heard does.
 * vii° and V share the dominant function, and moving from one to the other is not a progression at all (pp. 101–102), so the triad of a V⁷'s upper notes may be heard as part of the V⁷.
 * A complete vii° is a chord of its own after V, as V–vii° before I, which weakens V–I (p. 102), so behind it the seventh chord asks for its root within the triad's span.
 * The chord offered stops holding where the triad hears a member outside the seventh chord.
 */

import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { soundingBetween } from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  nameOf,
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  familyOf,
  pitchClassesOf,
  spelledMembers,
} from "#state/harmonicAnalysis/patterns/chord.ts";

export const behindDominantSeventh: BehindRule = {
  name: "dominantSeventh",
  offerOf: (heard, leader, _key, before) => {
    const notes = notesOf(heard, leader);
    const names = new Set(notes.map((note) => nameOf(note.spelling)));
    const isComplete = names.size === 3;
    for (const chord of seventhChordsOver(notes)) {
      const rootNotes = rootNoteIds(heard, leader, chord);
      const isRootBefore =
        before !== undefined &&
        pitchClassOf(before.chord.root) === pitchClassOf(chord.root);
      if (rootNotes.length === 0 && (isComplete || !isRootBefore)) continue;
      return {
        chord,
        reason: {
          condition:
            rootNotes.length > 0
              ? "The notes of the chord heard here are the upper notes of this seventh chord, its seventh among them, and its root sounds with them."
              : "The notes of the chord heard here are the upper notes of this seventh chord, its seventh among them, after a chord on its root.",
          isMet: true,
          noteIds: [...notes.map((note) => note.id), ...rootNotes],
        },
      };
    }
    return undefined;
  },
  endOf: (heard, leader, chord) => endBesideLeader(heard, leader, chord),
  membersOf: (heard, companion, end) =>
    soundingBetween(heard, companion.start, end)
      .filter((note) =>
        pitchClassesOf(companion.chord).includes(note.pitchClass),
      )
      .map((note) => note.id),
};

/** For each list of notes sounding, the members of each triad among them, by the triad's name, once worked out. */
const membersBySounding = new WeakMap<
  readonly ObservedNote[],
  Map<string, readonly ObservedNote[]>
>();

/** For each list of notes, the seventh chords over them, by quality, once worked out. */
const seventhsByNotes = new WeakMap<
  readonly ObservedNote[],
  Map<string, readonly Chord[]>
>();

/** The notes of a triad that sound within its span, held into it or struck in it, so far. */
export function notesOf(
  heard: Heard,
  leader: ChordHypothesis,
): readonly ObservedNote[] {
  if (familyOf(leader.chord) !== "Triad") return [];
  const sounding = soundingBetween(heard, leader.start, leader.end);
  const known = membersBySounding.get(sounding) ?? new Map();
  membersBySounding.set(sounding, known);
  const { root, quality } = leader.chord;
  const name = `${root.letter}${root.alter}${quality}`;
  const found = known.get(name) ?? spelledMembersAmong(leader.chord, sounding);
  known.set(name, found);
  return found;
}

function spelledMembersAmong(
  chord: Chord,
  notes: readonly ObservedNote[],
): readonly ObservedNote[] {
  const members = spelledMembers(chord).map(nameOf);
  return notes.filter((note) => members.includes(nameOf(note.spelling)));
}

/**
 * The seventh chords of the quality given whose upper members, as spelled, hold every note given, their seventh among them, where the notes are two or more and leave out the root.
 * The root of a dominant seventh chord is a major second above its seventh, and that of a diminished seventh chord an augmented second above it.
 */
export function seventhChordsOver(
  notes: readonly ObservedNote[],
  quality: "DominantSeventh" | "DiminishedSeventh" = "DominantSeventh",
): readonly Chord[] {
  const known = seventhsByNotes.get(notes) ?? new Map();
  seventhsByNotes.set(notes, known);
  const found = known.get(quality) ?? seventhChordsAmong(notes, quality);
  known.set(quality, found);
  return found;
}

function seventhChordsAmong(
  notes: readonly ObservedNote[],
  quality: "DominantSeventh" | "DiminishedSeventh",
): readonly Chord[] {
  const names = [...new Set(notes.map((note) => nameOf(note.spelling)))];
  if (names.length < 2) return [];
  return notes.flatMap((note) => {
    const chord: Chord = {
      root: transposed(note.spelling, 1, quality === "DominantSeventh" ? 2 : 3),
      quality,
    };
    const [root, ...upper] = spelledMembers(chord).map(nameOf);
    return names.includes(root ?? "") ||
      !names.every((name) => upper.includes(name))
      ? []
      : [chord];
  });
}

/** The notes of the seventh chord's root that sound within the triad's span, held into it or struck in it. */
function rootNoteIds(
  heard: Heard,
  leader: ChordHypothesis,
  chord: Chord,
): readonly number[] {
  const root = pitchClassOf(chord.root);
  return soundingBetween(heard, leader.start, leader.end)
    .filter((note) => note.pitchClass === root)
    .map((note) => note.id);
}

/** Where the seventh chord stops holding beside the triad: the first member the triad hears outside it, if one has been heard. */
export function endBesideLeader(
  heard: Heard,
  leader: ChordHypothesis,
  chord: Chord,
): number | undefined {
  const members = pitchClassesOf(chord);
  const ends = leader.memberIds.flatMap((id) => {
    const note = noteOf(heard, id);
    return note === undefined || members.includes(note.pitchClass)
      ? []
      : [Math.max(note.eventIndex, leader.start)];
  });
  return ends.length === 0 ? undefined : Math.min(...ends);
}
