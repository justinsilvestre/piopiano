/**
 * Ties between readings of one root over one span.
 * Temperley's preference rules label each segment of a piece with a root only (*Cognition*, p. 138).
 * A chord's mode and extension are read afterwards from which of the root's chord tones are present (p. 165),
 * so two readings of one root over one span are one analysis to those rules, and where their paths cost the same, the rules cannot rank one above the other.
 * The ranking then prefers the one it lists first, with the key's fit for a missing fifth deciding the order (see `keyQualityTies.ts`),
 * and the other stands behind it as a second reading of the notes it holds, as a chord offered behind its leader does (see `chordsBehind.ts`).
 */
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { pitchClassesOf } from "#state/harmonicAnalysis/patterns/chord.ts";

/**
 * The ids of the chords that tie with another reading of the same root over the same span, which leads them:
 * the reading on the best path, or where none of them is, the one listed first.
 */
export function sameRootTiesBehind(
  chords: readonly ChordHypothesis[],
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
    for (const each of group) if (each !== leader) behind.add(each.id);
  }
  return behind;
}
