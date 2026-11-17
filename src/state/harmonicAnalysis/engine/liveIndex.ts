/**
 * Live hypotheses looked up by what they are about, rather than by reading every live hypothesis of their kind.
 * Each index is built once for a list of live hypotheses and kept while that list is, so that the many lookups of one event share it.
 */

import {
  type Hypotheses,
  liveOfKind,
} from "#state/harmonicAnalysis/engine/expectationRaising.ts";
import type {
  ChordHypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";

/** The live chord hypotheses that begin at the event, in the order they were first set. */
export function liveChordsStartingAt(
  hypotheses: Hypotheses,
  event: number,
): readonly ChordHypothesis[] {
  const chords = liveOfKind(hypotheses, "Chord");
  return indexOf(chords, chordsByStart, (each) => each.start).get(event) ?? [];
}

/** The live Roman numerals that read the chord hypothesis with the given id, in the order they were first set. */
export function liveNumeralsOfChord(
  hypotheses: Hypotheses,
  chordId: string,
): readonly NumeralHypothesis[] {
  const numerals = liveOfKind(hypotheses, "Numeral");
  return (
    indexOf(numerals, numeralsByChord, (each) => each.chordId).get(chordId) ??
    []
  );
}

type Index<Key, Item> = WeakMap<
  readonly Item[],
  ReadonlyMap<Key, readonly Item[]>
>;

const chordsByStart: Index<number, ChordHypothesis> = new WeakMap();
const numeralsByChord: Index<string, NumeralHypothesis> = new WeakMap();

/** The items grouped by the key each gives, each group in the items' order, built once for the list. */
function indexOf<Key, Item>(
  items: readonly Item[],
  kept: Index<Key, Item>,
  keyOf: (item: Item) => Key,
): ReadonlyMap<Key, readonly Item[]> {
  const known = kept.get(items);
  if (known !== undefined) return known;
  const groups = new Map<Key, Item[]>();
  for (const item of items) {
    const group = groups.get(keyOf(item));
    if (group === undefined) groups.set(keyOf(item), [item]);
    else group.push(item);
  }
  kept.set(items, groups);
  return groups;
}
