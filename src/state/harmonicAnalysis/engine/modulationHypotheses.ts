/**
 * Modulations, and how a key gives way. A modulation from an open key to another opens once an authentic cadence in the other key
 * is heard, with notes foreign to the old key in the chords leading to it, unless the move is from a minor key to its relative major.
 * Walking back from the cadence through chords, each beginning where the one before ends and heard within the new key's scale,
 * the first of them with a note heard that is foreign to the old key marks where the change of key happens: the old key ends there,
 * and the chord before it, if diatonic in both keys, is the pivot chord. If the cadence is later ruled out, so is the modulation,
 * and the old key goes on again. A modulation is heard only from a key heard just before the change, to a key heard where it begins (see `keyStanding.ts`).
 */

import {
  isKnownLive,
  setAsideWithKey,
} from "#state/harmonicAnalysis/engine/dependence.ts";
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
  continuedKey,
  fitOf,
} from "#state/harmonicAnalysis/engine/keyHypotheses.ts";
import {
  type KeyStanding,
  keysByStatus,
} from "#state/harmonicAnalysis/engine/keyStanding.ts";
import {
  changedRanges,
  changedVersions,
  meetsAny,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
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
  changes: Changes,
  standing: KeyStanding = keysByStatus,
): readonly Hypothesis[] {
  const isHeardIn = (chord: ChordHypothesis, key: Key) =>
    chord.memberIds.every((id) => {
      const note = noteOf(heard, id);
      return note === undefined || isInScale(key, note.pitchClass);
    });
  const all = ofKinds(hypotheses, [
    "Cadence",
    "Chord",
    "Key",
    "Modulation",
    "Numeral",
  ]);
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
  // A modulation reads of a key only where it begins and whether it takes part, not how well the notes fit it.
  const keysChanged = [...changes].filter(([id, earlier]) => {
    const now = hypotheses.get(id);
    return (
      (earlier?.kind === "Key" || now?.kind === "Key") &&
      (earlier === undefined ||
        now === undefined ||
        earlier.start !== now.start ||
        isLive(earlier) !== isLive(now) ||
        confirmationOf(earlier) !== confirmationOf(now))
    );
  });
  const ranges = changedRanges(
    changes,
    hypotheses,
    (each) =>
      each.kind === "Chord" ||
      each.kind === "Numeral" ||
      each.kind === "Cadence",
    heard.eventIndex,
  );
  const chainOf = (cadence: CadenceHypothesis) => {
    const approach = chordOfNumeral(hypotheses, cadence.restsOn[0]);
    return approach === undefined
      ? undefined
      : walkBack(approach, cadence.key, endingAt, isHeardIn);
  };
  const isNear = (cadence: CadenceHypothesis) => {
    const first = chainOf(cadence)?.[0];
    const [low, high] = [
      (first?.start ?? cadence.start) - 1,
      (cadence.goalEnd ?? Number.POSITIVE_INFINITY) + 1,
    ];
    return changes.has(cadence.id) || meetsAny(ranges, [low, high]);
  };
  // Every cadence in a key gives the same modulations, so a key's cadences are worked from again together.
  const nearKeys = new Set([
    ...changedVersions(
      changes,
      hypotheses,
      (each): each is CadenceHypothesis => each.kind === "Cadence",
    ).map((each) => keyId(each.key)),
    ...cadences
      .filter(
        (each) =>
          keysChanged.length > 0 || standing.moved.size > 0 || isNear(each),
      )
      .map((each) => keyId(each.key)),
  ]);
  // A change of key is a modulation once a cadence that ends a phrase has confirmed the new key (Burstein & Straus, p. 374).
  const confirmed = confirmedKeys(keys, standing);
  const found = new Map<string, ModulationHypothesis>();
  for (const cadence of cadences) {
    if (!nearKeys.has(keyId(cadence.key))) continue;
    if (!confirmed.has(keyId(cadence.key))) continue;
    const approach = chordOfNumeral(hypotheses, cadence.restsOn[0]);
    const chain = chainOf(cadence);
    if (approach === undefined || chain === undefined) continue;
    for (const old of keys) {
      if (keyId(old.key) === keyId(cadence.key) || old.start >= approach.start)
        continue;
      // A key heard going on beside a change of key is the reading in which no change happens, so none starts from it.
      if (old.reasons.some((each) => each.condition === keyConditions.stays))
        continue;
      const hypothesis = heardFrom(
        hypotheses,
        modulationOf(old, cadence, chain, isHeardIn, endingAt),
        (modulation) => standing.supports(modulation, old),
      );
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
  const earlier = all.flatMap((each) =>
    each.kind === "Modulation" ? [each] : [],
  );
  const isRebuilt = (each: ModulationHypothesis) =>
    nearKeys.has(keyId(each.to));
  const kept = earlier.filter((each) => !isRebuilt(each) && isLive(each));
  return [
    ...rebuiltFrom(found, earlier, (each) => keyId(each.to), nearKeys),
    ...keysGivingWay(
      heard,
      all.flatMap((each) => (each.kind === "Key" ? [each] : [])),
      [...kept, ...found.values()].filter(isLive),
      standing,
    ),
  ];
}

/** The keys a cadence has confirmed, of the hypotheses heard where they begin. */
function confirmedKeys(
  keys: readonly KeyHypothesis[],
  standing: KeyStanding,
): ReadonlySet<string> {
  return new Set(
    keys
      .filter(
        (each) =>
          each.confirmedBy !== undefined &&
          standing.isHeardAt(each, each.start),
      )
      .map((each) => keyId(each.key)),
  );
}

/** The modulation where its old key is heard just before the change; otherwise, set aside where it was given before, and none where it was not. */
function heardFrom(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  modulation: ModulationHypothesis | undefined,
  isOldKeyHeard: (modulation: ModulationHypothesis) => boolean,
): ModulationHypothesis | undefined {
  if (modulation === undefined || isOldKeyHeard(modulation)) return modulation;
  return isKnownLive(hypotheses, modulation.id)
    ? setAsideWithKey(modulation)
    : undefined;
}

function confirmationOf(hypothesis: Hypothesis): string | undefined {
  return hypothesis.kind === "Key" ? hypothesis.confirmedBy : undefined;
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
    // The change of key lasts from where it begins through the cadence that confirms it.
    end: cadence.end,
    status: cadence.status === "Open" ? "Open" : cadence.status,
    fit: 1,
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
 * Each key as the modulations away from it leave it, once a cadence that ends a phrase on the best path has confirmed the new key:
 * ending where the earliest of them happens, or going on again if a modulation that had ended it is ruled out.
 * Where a key ends this way, the same key is also heard going on from there, as the rival of the change of key:
 * the music may stay in the old key, with the new one only tonicized (Kostka, Payne & Almén, p. 299).
 */
function keysGivingWay(
  heard: Heard,
  keys: readonly KeyHypothesis[],
  modulations: readonly ModulationHypothesis[],
  standing: KeyStanding,
): readonly KeyHypothesis[] {
  const confirmed = confirmedKeys(keys, standing);
  return keys.flatMap((key): readonly KeyHypothesis[] => {
    if (!isLive(key)) return [];
    const points = modulations
      .filter(
        (each) => each.restsOn[0] === key.id && confirmed.has(keyId(each.to)),
      )
      .map((each) => each.point)
      // The key heard going on from a change of key begins at that change, so the change does not end it again.
      .filter((point) => point > key.start);
    const end = points.length === 0 ? undefined : Math.min(...points);
    const wasEndedHere = key.reasons.some(
      (each) => each.condition === keyConditions.leaves,
    );
    if (end === undefined) {
      if (!wasEndedHere || key.status !== "Ended" || key.end === undefined)
        return [];
      const goingOn = keys.find(
        (each) =>
          each.id === continuedKey(heard, key, key.end ?? 0).id &&
          each.reasons.some((one) => one.condition === keyConditions.stays),
      );
      return [
        { ...key, end: undefined, status: "Open" as const, reasons: [] },
        ...(goingOn === undefined
          ? []
          : [{ ...goingOn, status: "Closed" as const }]),
      ];
    }
    if (key.end === end) return [];
    const goingOn = continuedKey(heard, key, end);
    return [
      {
        ...key,
        end,
        status: "Ended" as const,
        fit: fitOf(heard, key.key, key.start, end),
        reasons: [
          {
            condition: keyConditions.leaves,
            isMet: true,
            isFinding: true,
            noteIds: [],
          },
        ],
      },
      ...(keys.some((each) => each.id === goingOn.id) ? [] : [goingOn]),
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
