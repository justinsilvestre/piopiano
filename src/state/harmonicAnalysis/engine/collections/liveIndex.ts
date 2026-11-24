/**
 * Live hypotheses looked up by what they are about, rather than by reading every live hypothesis of their kind.
 * Each index is built once for a list of live hypotheses and kept while that list is, so that the many lookups of one event share it.
 * Settled hypotheses, which a revision no longer lists, are looked up by place or by what rests on them.
 */

import {
  type Hypotheses,
  liveOfKind,
} from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import {
  type ChordHypothesis,
  isLive,
  type NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { Revision } from "#state/harmonicAnalysis/engine/revision.ts";

/** The live chord hypotheses that begin at the event, in the order they were first set. */
export function liveChordsStartingAt(
  hypotheses: Hypotheses,
  event: number,
): readonly ChordHypothesis[] {
  const chords = liveOfKind(hypotheses, "Chord");
  const listed =
    indexOf(chords, chordsByStart, (each) => each.start).get(event) ?? [];
  if (!(hypotheses instanceof Revision)) return listed;
  const settled = hypotheses
    .settledMeeting("Chord", event, event)
    .flatMap((each) =>
      each.kind === "Chord" && isLive(each) && each.start === event
        ? [each]
        : [],
    );
  return settled.length === 0
    ? listed
    : hypotheses.inFirstSetOrder([...listed, ...settled]);
}

/** The live Roman numerals that read the chord hypothesis with the given id, in the order they were first set. */
export function liveNumeralsOfChord(
  hypotheses: Hypotheses,
  chordId: string,
): readonly NumeralHypothesis[] {
  const numerals = liveOfKind(hypotheses, "Numeral");
  const listed =
    indexOf(numerals, numeralsByChord, (each) => each.chordId).get(chordId) ??
    [];
  if (!(hypotheses instanceof Revision)) return listed;
  const settled = hypotheses.dependentsOf(chordId).flatMap((id) => {
    const each = hypotheses.get(id);
    return each?.kind === "Numeral" &&
      isLive(each) &&
      each.chordId === chordId &&
      !listed.includes(each)
      ? [each]
      : [];
  });
  return settled.length === 0
    ? listed
    : hypotheses.inFirstSetOrder([...listed, ...settled]);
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
