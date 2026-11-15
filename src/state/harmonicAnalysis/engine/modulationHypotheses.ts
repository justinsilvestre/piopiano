/**
 * Modulations, and how a key gives way. A modulation from an open key to another opens once an authentic cadence in the other key
 * is heard, with notes foreign to the old key in the chords leading to it, unless the move is from a minor key to its relative major.
 * Walking back from the cadence through chords, each beginning where the one before ends and heard within the new key's scale,
 * the first of them with a note heard that is foreign to the old key marks where the change of key happens: the old key ends there,
 * and the chord before it, if diatonic in both keys, is the pivot chord. If the cadence is later ruled out, so is the modulation,
 * and the old key goes on again.
 */

import type {
  CadenceHypothesis,
  ChordHypothesis,
  Hypothesis,
  KeyHypothesis,
  ModulationHypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/observations/heard.ts";
import { pitchClassesOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  abruptModulation,
  commonToneModulation,
  enharmonicModulation,
  isDiatonic,
  isInScale,
  isRelativeMajorOf,
  type Key,
  keyConditions,
  keyId,
  keyName,
  modulation,
} from "#state/harmonicAnalysis/patterns/key.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";

/** The most chords to walk back through from a cadence, so that the search stays short. */
const LONGEST_WALK = 32;

export function derivedModulations(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly Hypothesis[] {
  const isHeardIn = (chord: ChordHypothesis, key: Key) =>
    chord.memberIds.every((id) => {
      const note = noteOf(heard, id);
      return note === undefined || isInScale(key, note.pitchClass);
    });
  const all = [...hypotheses.values()];
  const chords = all.flatMap((each) =>
    each.kind === "Chord" && isLive(each) ? [each] : [],
  );
  const endingAt = new Map<number, ChordHypothesis[]>();
  for (const chord of chords)
    if (chord.end !== undefined)
      endingAt.set(chord.end, [...(endingAt.get(chord.end) ?? []), chord]);
  const keys = all.flatMap((each) =>
    each.kind === "Key" && isLive(each) ? [each] : [],
  );
  const cadences = all.flatMap((each) =>
    each.kind === "Cadence" && each.cadence === "Authentic" && isLive(each)
      ? [each]
      : [],
  );
  const found = new Map<string, ModulationHypothesis>();
  for (const cadence of cadences) {
    const approach = chordOfNumeral(hypotheses, cadence.restsOn[0]);
    if (approach === undefined) continue;
    const chain = walkBack(approach, cadence.key, endingAt, isHeardIn);
    for (const old of keys) {
      if (keyId(old.key) === keyId(cadence.key) || old.start >= approach.start)
        continue;
      const hypothesis = modulationOf(old, cadence, chain, isHeardIn, endingAt);
      const known = found.get(hypothesis?.id ?? "");
      if (
        hypothesis !== undefined &&
        (known === undefined ||
          (known.end ?? Number.POSITIVE_INFINITY) >
            (hypothesis.end ?? Number.POSITIVE_INFINITY))
      )
        found.set(hypothesis.id, hypothesis);
    }
  }
  const lost = all.flatMap((each) =>
    each.kind === "Modulation" && !found.has(each.id) && isLive(each)
      ? [{ ...each, status: "Closed" as const }]
      : [],
  );
  return [
    ...found.values(),
    ...lost,
    ...keysGivingWay(keys, [...found.values()]),
  ];
}

/** The chords leading to the given one, latest last, each beginning where the one before ends and with every note heard in it in the key. */
function walkBack(
  last: ChordHypothesis,
  key: Key,
  endingAt: ReadonlyMap<number, readonly ChordHypothesis[]>,
  isHeardIn: (chord: ChordHypothesis, key: Key) => boolean,
): readonly ChordHypothesis[] {
  const chain = [last];
  let current = last;
  while (chain.length < LONGEST_WALK) {
    const before = (endingAt.get(current.start) ?? []).find((each) =>
      isHeardIn(each, key),
    );
    if (before === undefined) break;
    chain.unshift(before);
    current = before;
  }
  return chain;
}

function modulationOf(
  old: KeyHypothesis,
  cadence: CadenceHypothesis,
  chain: readonly ChordHypothesis[],
  isHeardIn: (chord: ChordHypothesis, key: Key) => boolean,
  endingAt: ReadonlyMap<number, readonly ChordHypothesis[]>,
): ModulationHypothesis | undefined {
  const inOldKey = chain.filter((each) => each.start >= old.start);
  const pointIndex = inOldKey.findIndex((each) => !isHeardIn(each, old.key));
  const isRelative = isRelativeMajorOf(old.key, cadence.key);
  if (pointIndex < 0 && !isRelative) return undefined;
  const point = inOldKey[pointIndex < 0 ? inOldKey.length - 1 : pointIndex];
  if (point === undefined) return undefined;
  const before =
    pointIndex > 0
      ? inOldKey[pointIndex - 1]
      : (endingAt.get(point.start) ?? []).find((each) =>
          isHeardIn(each, old.key),
        );
  const pivot =
    before !== undefined &&
    isDiatonic(before.chord, old.key) &&
    isDiatonic(before.chord, cadence.key)
      ? before
      : undefined;
  const from = keyName(old.key);
  const to = keyName(cadence.key);
  return {
    kind: "Modulation",
    id: `modulation:${old.id}:${keyId(cadence.key)}`,
    layer: "Key",
    label: `${from} → ${to}`,
    claim: `The music modulates from ${from} to ${to}${pivot === undefined ? "" : `, with ${pivot.label} as the pivot chord`}, confirmed by a cadence in ${to}.`,
    pattern: techniqueOf(before, pivot, point),
    start: pivot?.start ?? point.start,
    end: cadence.start,
    status: cadence.status === "Open" ? "Open" : cadence.status,
    support: 1,
    restsOn: [
      old.id,
      cadence.id,
      ...(pivot === undefined ? [] : [pivot.id]),
      point.id,
    ],
    reasons: [
      {
        condition: keyConditions.confirmed,
        isMet: true,
        noteIds: [],
        via: cadence.id,
      },
      {
        condition: keyConditions.foreign,
        isMet: true,
        noteIds: [],
        via: point.id,
      },
    ],
    from: old.key,
    to: cadence.key,
    point: point.start,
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

/**
 * Each key as the modulations away from it leave it: ending where the earliest of them happens,
 * or going on again if a modulation that had ended it is ruled out.
 */
function keysGivingWay(
  keys: readonly KeyHypothesis[],
  modulations: readonly ModulationHypothesis[],
): readonly KeyHypothesis[] {
  return keys.flatMap((key): readonly KeyHypothesis[] => {
    const points = modulations
      .filter((each) => each.restsOn[0] === key.id)
      .map((each) => each.point);
    const end = points.length === 0 ? undefined : Math.min(...points);
    const wasEndedHere = key.reasons.some(
      (each) => each.condition === keyConditions.leaves,
    );
    if (end === undefined)
      return wasEndedHere && key.status === "Ended"
        ? [{ ...key, end: undefined, status: "Open" as const, reasons: [] }]
        : [];
    if (key.end === end) return [];
    return [
      {
        ...key,
        end,
        status: "Ended" as const,
        reasons: [
          { condition: keyConditions.leaves, isMet: true, noteIds: [] },
        ],
      },
    ];
  });
}

function chordOfNumeral(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  numeralId: string | undefined,
): ChordHypothesis | undefined {
  const numeral = hypotheses.get(numeralId ?? "") as
    | NumeralHypothesis
    | undefined;
  const chord =
    numeral === undefined ? undefined : hypotheses.get(numeral.chordId);
  return chord?.kind === "Chord" ? chord : undefined;
}
