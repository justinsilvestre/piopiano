/**
 * Changes of key: one wherever the best path of keys passes from one key to another (see `keyLayer.ts`).
 * The point of the change is the first event of the new key on that path. The chord on the best path of chords that ends at the point,
 * or sounds across it, is the pivot chord where it is diatonic in both keys.
 * Only the changes from the window of the key search on are worked out again; those before it stay as they were.
 */

import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  type ChordHypothesis,
  type Hypothesis,
  isLive,
  type KeyHypothesis,
  type ModulationHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import { pitchClassesOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  abruptModulation,
  commonToneModulation,
  enharmonicModulation,
  isDiatonic,
  keyConditions,
  keyId,
  keyName,
  modulation,
} from "#state/harmonicAnalysis/patterns/key.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";

/**
 * The changes of key on the best path of keys from the given event on, with the earlier changes from there on that it no longer gives closed.
 * The chords are the best path of chords.
 */
export function derivedModulations(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  keys: Ranking,
  chords: readonly Segment[],
  since: number,
): readonly ModulationHypothesis[] {
  const found = new Map<string, ModulationHypothesis>();
  for (let index = keys.best.length - 1; index > 0; index--) {
    const to = keys.best[index] as Segment;
    if (to.from < since) break;
    const old = hypotheses.get((keys.best[index - 1] as Segment).id);
    const next = hypotheses.get(to.id);
    if (old?.kind !== "Key" || next?.kind !== "Key") continue;
    const change = modulationOf(
      old,
      next,
      to.from,
      chordsAround(hypotheses, chords, to.from),
    );
    found.set(change.id, change);
  }
  const closed = ofKinds(hypotheses, ["Modulation"]).flatMap((each) =>
    each.kind === "Modulation" &&
    isLive(each) &&
    each.point >= since &&
    !found.has(each.id)
      ? [{ ...each, status: "Closed" as const }]
      : [],
  );
  return [...found.values(), ...closed];
}

/** The chords on the best path of chords around a point: the one that ends at it or sounds across it, and the one sounding at it. */
type ChordsAround = Readonly<{
  before: ChordHypothesis | undefined;
  at: ChordHypothesis | undefined;
}>;

function chordsAround(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  chords: readonly Segment[],
  point: number,
): ChordsAround {
  const chordAt = (event: number) => {
    const segment = segmentAt(chords, event);
    const chord = hypotheses.get(segment?.id ?? "");
    return chord?.kind === "Chord" ? chord : undefined;
  };
  return {
    before: point > 0 ? chordAt(point - 1) : undefined,
    at: chordAt(point),
  };
}

/** The segment of the path that covers the event, found by a binary search. */
function segmentAt(
  path: readonly Segment[],
  event: number,
): Segment | undefined {
  let low = 0;
  let high = path.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((path[middle]?.to ?? 0) <= event) low = middle + 1;
    else high = middle;
  }
  const found = path[low];
  return found !== undefined && found.from <= event ? found : undefined;
}

function modulationOf(
  old: KeyHypothesis,
  next: KeyHypothesis,
  point: number,
  { before, at }: ChordsAround,
): ModulationHypothesis {
  const pivot =
    before !== undefined &&
    isDiatonic(before.chord, old.key) &&
    isDiatonic(before.chord, next.key)
      ? before
      : undefined;
  const from = keyName(old.key);
  const to = keyName(next.key);
  const end = at?.end ?? (at === undefined ? point + 1 : undefined);
  return {
    kind: "Modulation",
    id: `modulation:${old.id}:${keyId(next.key)}`,
    layer: "Key",
    label: `${from} → ${to}`,
    claim: `The music changes key from ${from} to ${to}${pivot === undefined ? "" : `, with ${pivot.label} as the pivot chord`}.`,
    pattern: at === undefined ? modulation : techniqueOf(before, pivot, at),
    start: Math.min(pivot?.start ?? point, point),
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn: [
      old.id,
      next.id,
      ...(pivot === undefined ? [] : [pivot.id]),
      ...(at === undefined ? [] : [at.id]),
    ],
    reasons: [{ condition: keyConditions.change, isMet: true, noteIds: [] }],
    from: old.key,
    to: next.key,
    point,
  };
}

/**
 * How the change of key is made: through a pivot chord; through a diminished seventh or German augmented sixth chord reinterpreted
 * enharmonically; through a tone the chords on either side share; or abruptly, with none of these.
 */
function techniqueOf(
  before: ChordHypothesis | undefined,
  pivot: ChordHypothesis | undefined,
  point: ChordHypothesis,
): Pattern {
  const isReinterpreted = (chord: ChordHypothesis | undefined) =>
    chord !== undefined &&
    ["DiminishedSeventh", "GermanSixth"].includes(chord.chord.quality);
  // A diminished seventh or German sixth fits two keys only respelled, so as a pivot it makes the modulation enharmonic.
  if (isReinterpreted(pivot)) return enharmonicModulation;
  if (pivot !== undefined || before === undefined) return modulation;
  if ([before, point].some(isReinterpreted)) return enharmonicModulation;
  const shared = pitchClassesOf(before.chord).some((each) =>
    pitchClassesOf(point.chord).includes(each),
  );
  return shared ? commonToneModulation : abruptModulation;
}
