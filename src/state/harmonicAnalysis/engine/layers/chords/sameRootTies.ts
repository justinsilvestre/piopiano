/**
 * Ties between readings of one root over one span that differ only in members that do not sound there, such as Bm7 and Bø7 over B, D and A.
 * Temperley's preference rules label each segment of a piece with a root only (*Cognition*, p. 138).
 * A chord's mode and extension are read afterwards from which of the root's chord tones are present (p. 165),
 * so where the readings differ only in tones that are absent, they are one analysis to those rules, and the notes cannot rank one above the other.
 * The ranking then prefers the one it lists first, with the key's fit for a missing fifth deciding the order (see `keyQualityTies.ts`),
 * and the other stands behind it as a second reading of the notes it holds, as a chord offered behind its leader does (see `chordsBehind.ts`).
 * Readings that differ in a note that sounds, as Gmaj7 and G do over a sounding F♯, differ in what the rules weigh, and a tie between them is left as it is.
 */
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { PitchClass } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { pitchClassesOf } from "#state/harmonicAnalysis/patterns/chord.ts";

/**
 * The ids of the chords that tie with another reading of the same root over the same span, differing from it only in members that do not sound there,
 * which leads them: the reading on the best path, or where none of them is, the one listed first.
 */
export function sameRootTiesBehind(
  chords: readonly ChordHypothesis[],
  soundingIn: (chord: ChordHypothesis) => ReadonlySet<PitchClass>,
  isOnBest: (id: string) => boolean,
  isTied: (id: string) => boolean,
): ReadonlySet<string> {
  const groups = new Map<string, ChordHypothesis[]>();
  for (const chord of chords.filter((each) => isTied(each.id))) {
    const name = `${chord.start}:${chord.end}:${pitchClassesOf(chord.chord)[0]}`;
    groups.set(name, [...(groups.get(name) ?? []), chord]);
  }
  const behind = new Set<string>();
  for (const group of groups.values()) {
    const leader =
      group.find((each) => isOnBest(each.id)) ?? (group[0] as ChordHypothesis);
    const sounding = soundingIn(leader);
    for (const each of group)
      if (each !== leader && soundsAlike(each, leader, sounding))
        behind.add(each.id);
  }
  return behind;
}

/** Whether every member that one chord has and the other lacks is silent. */
function soundsAlike(
  one: ChordHypothesis,
  other: ChordHypothesis,
  sounding: ReadonlySet<PitchClass>,
): boolean {
  const ones = new Set(pitchClassesOf(one.chord));
  const others = new Set(pitchClassesOf(other.chord));
  return [
    ...[...ones].filter((each) => !others.has(each)),
    ...[...others].filter((each) => !ones.has(each)),
  ].every((each) => !sounding.has(each));
}
