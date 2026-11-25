/**
 * Whether notes heard together fit a second chord as well as the chord preferred over them:
 * two or more of the members heard belong to both (see `behindSetAside.ts`),
 * or the second chord has as many of its members heard as the preferred chord (see `behindSetAsideAsManyNotes.ts`).
 */
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  modulo,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  familyOf,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/**
 * Whether the notes heard fit the second chord as well as the leader:
 * two or more of the members heard belong to both, and the notes heard tell the second chord from the other chords on its root.
 * A chord on the leader's root names the same harmony, its seventh coming and going as a figure over it (Kostka, Payne & Almén, p. 220), so it is left out.
 */
export function isHeardAsEither(
  notes: readonly ObservedNote[],
  chord: Chord,
  leader: Chord,
): boolean {
  if (pitchClassOf(chord.root) === pitchClassOf(leader.root)) return false;
  const own = pitchClassesHeard(notes, chord);
  const leaders = pitchClassesHeard(notes, leader);
  const shared = [...own].filter((each) => leaders.has(each)).length;
  return shared >= 2 && isQualityHeard(chord, own);
}

/**
 * Whether the notes heard hold the second chord at least as well as the leader, though fewer than two of its members heard belong to both:
 * two or more of its members are heard, at least as many as the leader's, and the notes heard tell it from the other chords on its root.
 * A chord on the leader's root is left out, as for `isHeardAsEither`.
 */
export function isHeardAsWell(
  notes: readonly ObservedNote[],
  chord: Chord,
  leader: Chord,
): boolean {
  if (pitchClassOf(chord.root) === pitchClassOf(leader.root)) return false;
  const own = pitchClassesHeard(notes, chord);
  const leaders = pitchClassesHeard(notes, leader);
  const shared = [...own].filter((each) => leaders.has(each)).length;
  return (
    shared < 2 &&
    own.size >= 2 &&
    own.size >= leaders.size &&
    isQualityHeard(chord, own)
  );
}

/**
 * Whether the members heard tell the chord from the other chords on its root.
 * A triad that leaves a member out almost always leaves out its fifth (Kostka, Payne & Almén, p. 121), so its third must be heard;
 * a diminished or augmented fifth is what sets the triad apart from the major or minor triad on its root, so it must be heard too, a choice of the analysis.
 * A seventh chord keeps its root and its seventh, without which it loses the sound of a seventh chord (p. 224).
 * Ninth chords and augmented sixths are left out, a choice of the analysis.
 */
export function isQualityHeard(
  chord: Chord,
  heard: ReadonlySet<number>,
): boolean {
  const family = familyOf(chord);
  if (family !== "Triad" && family !== "Seventh") return false;
  const [root = 0, third = 0, fifth = 0, seventh = 0] = pitchClassesOf(chord);
  const isFifthPerfect = modulo(fifth - root, 12) === 7;
  return (
    heard.has(third) &&
    (isFifthPerfect || heard.has(fifth)) &&
    (family === "Triad" || (heard.has(root) && heard.has(seventh)))
  );
}

function pitchClassesHeard(
  notes: readonly ObservedNote[],
  chord: Chord,
): ReadonlySet<number> {
  const members = pitchClassesOf(chord);
  return new Set(
    notes
      .map((note) => note.pitchClass)
      .filter((each) => members.includes(each)),
  );
}
