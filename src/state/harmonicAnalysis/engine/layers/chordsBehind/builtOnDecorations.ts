/**
 * Chords offered behind others whose dissonant member is a decoration of the harmony on the same root.
 * The compatibility rule hears the root, the fifth, the third, the minor third, the minor seventh, the diminished fifth and the minor ninth as chord tones,
 * and every other relation to the root as ornamental, among them the augmented fifth, the major seventh and the major ninth (Temperley, *Cognition*, p. 149).
 * A nonchord tone is a tone that is not a member of the chord (Kostka, Payne & Almén, p. 204):
 * a passing tone fills in the space between two other tones by step, and a neighbouring tone leaves one tone by step and comes back to it (p. 204),
 * and so is an incomplete neighbour, or appoggiatura, approached by leap and left by step (p. 205).
 * Such embellishing tones may be ignored in identifying the harmony (Burstein & Straus, p. 128).
 * A chromatic passing tone may fill in the whole step between two notes, as G♯ does between G and A (Kostka, Payne & Almén, p. 187), and taken as a member it makes a major triad an augmented one.
 * So an augmented triad, a major seventh chord or a ninth chord offered behind another names no harmony of its own
 * once every note of its member at an ornamental relation to its root is a passing or neighbour tone that the next note in its line has confirmed,
 * and a chord on the same root without that member is heard over its whole span: that chord names the harmony beneath the decoration.
 * The diminished seventh of a diminished seventh chord is also ornamental to its root by that rule, but the chord is one of its own, with the dominant function (p. 242), so it is not asked about.
 */

import {
  type ChordHypothesis,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { embellishmentIdOf } from "#state/harmonicAnalysis/engine/layers/embellishments/embellishmentHypotheses.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  pitchClassesOf,
  type Quality,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Role } from "#state/harmonicAnalysis/patterns/embellishment.ts";

/** The member, from 0 for the root, at an ornamental relation to the root, for each quality that has one. */
const ORNAMENTAL_MEMBER: Readonly<Partial<Record<Quality, number>>> = {
  Augmented: 2,
  MajorSeventh: 3,
  DominantNinth: 4,
};

const DECORATING_ROLES: readonly Role[] = [
  "Passing",
  "Neighbor",
  "IncompleteNeighbor",
];

/**
 * Whether the chord offered holds a member at an ornamental relation to its root, heard, every note of which is a confirmed passing or neighbour tone,
 * and one of the chords given, live and on the same root without that member, is heard over the whole span of the chord offered.
 */
export function isBuiltOnDecorations(
  heard: Heard,
  companion: ChordHypothesis,
  {
    hypotheses,
    chords,
  }: Readonly<{
    hypotheses: ReadonlyMap<string, Hypothesis>;
    chords: () => readonly ChordHypothesis[];
  }>,
): boolean {
  const member = ORNAMENTAL_MEMBER[companion.chord.quality];
  if (member === undefined) return false;
  const pitchClasses = pitchClassesOf(companion.chord);
  const ornamental = pitchClasses[member];
  const notes = companion.memberIds.filter(
    (id) => noteOf(heard, id)?.pitchClass === ornamental,
  );
  return (
    notes.length > 0 &&
    notes.every((noteId) => isConfirmedDecoration(hypotheses, noteId)) &&
    chords().some(
      (each) =>
        each.id !== companion.id &&
        isLive(each) &&
        pitchClassesOf(each.chord)[0] === pitchClasses[0] &&
        !pitchClassesOf(each.chord).includes(ornamental as number) &&
        each.start <= companion.start &&
        (each.end === undefined ||
          (companion.end !== undefined && each.end >= companion.end)),
    )
  );
}

function isConfirmedDecoration(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  noteId: number,
): boolean {
  return DECORATING_ROLES.some((role) => {
    const each = hypotheses.get(embellishmentIdOf(noteId, role));
    return each?.kind === "Embellishment" && each.status === "Ended";
  });
}
