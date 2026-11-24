/**
 * Ties between chord readings that differ only in a fifth that does not sound, broken toward the key heard where the chord begins.
 * Two chords on one root, such as Am7 and Aø7 over A, C and G, can explain the notes equally, and the ranking takes the one it lists first.
 * The member an incomplete chord leaves out is almost always its fifth (Kostka, Payne & Almén, p. 121), and a listener takes it from the key.
 * A missing third is rare, since it leaves a hollow sonority (Burstein & Straus, p. 167), so a tie on the third is left as it is. Of two readings that differ in their fifth:
 * - first, the reading whose missing members are all in the key's scale is listed first. In minor both forms of the sixth and seventh degrees
 *   belong to the key (p. 55), so in C minor Aø7, whose missing E♭ is in the scale, comes before Am7, whose missing E is not;
 * - then, where the missing members of both are in the scale, as both forms of a minor key's sixth and seventh degrees are,
 *   the key's usual chord on that degree is listed first (pp. 55, 58, 62): in A minor B°, the usual ii°, comes before Bm.
 * Only the order changes, so where the two readings' costs differ, the cheaper one is still preferred.
 */
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { PitchClass } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  familyOf,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { isInScale, type Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { usualQualityOf } from "#state/harmonicAnalysis/patterns/usualQuality.ts";

/** What each way of fitting the key counts for, so that missing members in the scale outweigh the usual chord of the degree. */
const IN_SCALE = 2;
const USUAL = 1;

const FIFTH = 2;

/**
 * The chords in the order the ranking lists them: as given, except that a chord that the key fits less well than another over the same span,
 * differing from it only in a fifth that does not sound there, comes right after that chord.
 */
export function inKeyOrder(
  chords: readonly ChordHypothesis[],
  soundingIn: (chord: ChordHypothesis) => ReadonlySet<PitchClass>,
  keyAt: (event: number) => Key | undefined,
): readonly ChordHypothesis[] {
  const after = new Map<string, ChordHypothesis[]>();
  const moved = new Set<string>();
  for (const group of spanGroupsOf(chords)) {
    const key = keyAt(group[0]?.start ?? 0);
    if (group.length < 2 || key === undefined) continue;
    const sounding = soundingIn(group[0] as ChordHypothesis);
    const fitOf = (chord: ChordHypothesis) => keyFitOf(chord, key, sounding);
    const best = group.reduce((one, other) =>
      fitOf(other) > fitOf(one) ? other : one,
    );
    for (const chord of group) {
      if (
        fitOf(chord) >= fitOf(best) ||
        !differsOnlyInFifth(chord, best, sounding)
      )
        continue;
      moved.add(chord.id);
      after.set(best.id, [...(after.get(best.id) ?? []), chord]);
    }
  }
  if (moved.size === 0) return chords;
  return chords.flatMap((chord) =>
    moved.has(chord.id) ? [] : [chord, ...(after.get(chord.id) ?? [])],
  );
}

/** How well the key fits the chord's members that do not sound: more where they are all in its scale, and more again where the chord is the usual one on its degree. */
function keyFitOf(
  chord: ChordHypothesis,
  key: Key,
  sounding: ReadonlySet<PitchClass>,
): number {
  const members = pitchClassesOf(chord.chord);
  const isInKey = members
    .filter((each) => !sounding.has(each))
    .every((each) => isInScale(key, each));
  const isUsual =
    usualQualityOf(key, members[0] as PitchClass, familyOf(chord.chord)) ===
    chord.chord.quality;
  return (isInKey ? IN_SCALE : 0) + (isUsual ? USUAL : 0);
}

/** The chords grouped by span, root and family: the chords that could differ only in members that do not sound. */
function spanGroupsOf(
  chords: readonly ChordHypothesis[],
): readonly (readonly ChordHypothesis[])[] {
  const groups = new Map<string, ChordHypothesis[]>();
  for (const chord of chords) {
    const root = pitchClassesOf(chord.chord)[0];
    const name = `${chord.start}:${chord.end}:${root}:${familyOf(chord.chord)}`;
    groups.set(name, [...(groups.get(name) ?? []), chord]);
  }
  return [...groups.values()];
}

/** Whether the two chords differ only in their fifths, neither of which sounds in their span. */
function differsOnlyInFifth(
  chord: ChordHypothesis,
  other: ChordHypothesis,
  sounding: ReadonlySet<PitchClass>,
): boolean {
  const own = pitchClassesOf(chord.chord);
  const others = pitchClassesOf(other.chord);
  return (
    own.length === others.length &&
    own.every((each, member) =>
      member === FIFTH
        ? !sounding.has(each) && !sounding.has(others[member] as PitchClass)
        : each === others[member],
    )
  );
}
