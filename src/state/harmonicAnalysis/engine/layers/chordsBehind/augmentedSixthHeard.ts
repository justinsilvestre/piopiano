/**
 * Where an augmented sixth chord can be heard to begin.
 * The crucial interval of every augmented sixth chord is the augmented sixth itself (Kostka, Payne & Almén, p. 392),
 * formed by the lowered sixth degree in the bass and the raised fourth degree above it (p. 382),
 * and the chord is built from intervals above its bass rather than from thirds above a root (Burstein & Straus, p. 410).
 * Other bass positions occur, most often the raised fourth degree or the tonic, where the interval may be inverted into a diminished third (Kostka, Payne & Almén, p. 391),
 * so the bass may be any member of the chord, but both notes of the interval must sound.
 */

import {
  bassAt,
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  type Chord,
  familyOf,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/**
 * Whether the chord can be heard from the event given as far as its augmented sixth goes:
 * a chord that is not an augmented sixth chord always can, and an augmented sixth chord only where its bass and both notes of its augmented sixth are sounding there,
 * the bass being one of its members.
 */
export function isAugmentedSixthHeardAt(
  heard: Heard,
  chord: Chord,
  event: number,
): boolean {
  if (familyOf(chord) !== "AugmentedSixth") return true;
  const members = pitchClassesOf(chord);
  const sounding = new Set(
    soundingAt(heard, event).map((note) => note.pitchClass),
  );
  const bass = bassAt(heard, event);
  return (
    bass !== undefined &&
    members.includes(bass.pitchClass) &&
    sounding.has(members[0] ?? -1) &&
    sounding.has(members.at(-1) ?? -1)
  );
}
