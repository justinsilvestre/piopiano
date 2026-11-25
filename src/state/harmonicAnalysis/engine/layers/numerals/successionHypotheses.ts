/**
 * Patterns of one chord following another, span to span. A deceptive progression opens where a dominant of a key the analysis holds
 * through both chords, and hears where each begins (see `keyStanding.ts`), is followed by a chord other than the tonic triad and not by more dominant harmony; a mediant relationship where two chords whose roots are a third apart follow one another,
 * and a mediant chain where the same chromatic mediant relationship follows again. A dominant with a substituted sixth is heard
 * where a iii⁶ in major, or III⁺⁶ in minor, over the fifth degree goes to I. Each closes once the chords it rests on no longer allow it.
 */

import { startingAtFinder } from "#state/harmonicAnalysis/engine/collections/placeLookup.ts";
import { statusAfter } from "#state/harmonicAnalysis/engine/derived.ts";
import type {
  ChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
  SuccessionHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { behindTriadBeforeSeventh } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindTriadBeforeSeventh.ts";
import {
  type KeyStanding,
  keysByStatus,
} from "#state/harmonicAnalysis/engine/layers/keys/keyStanding.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  modulo,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  anchorsNear,
  changedRanges,
  rebuiltFrom,
  withRanges,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  dependentsOf,
  inFirstSetOrder,
  meeting,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import { deceptiveProgression } from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  familyOf,
  pitchClassesOf,
  symbolOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { dominantWithSubstitutedSixth } from "#state/harmonicAnalysis/patterns/dominantWithSubstitutedSixth.ts";
import {
  type Key,
  keyId,
  keyName,
} from "#state/harmonicAnalysis/patterns/key.ts";
import {
  chromaticMediant,
  mediantChain,
  mediantPatterns,
  mediantRelationOf,
} from "#state/harmonicAnalysis/patterns/mediant.ts";
import {
  isDominantOfKey,
  isTonic,
  type Numeral,
} from "#state/harmonicAnalysis/patterns/numeral.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const successionConditions = {
  follows: "The second chord begins where the first ends.",
  deceptive:
    "A dominant of the key is followed by a chord other than its tonic triad, and not by more dominant harmony.",
  mediant: (name: string) => `The two chords stand in a ${name.toLowerCase()}.`,
  chain:
    "Each chord stands in the same chromatic mediant relationship to the one before.",
  substitutedSixth:
    "A triad on the third degree over the fifth goes to I, so that its root is the sixth above a dominant whose fifth it replaces.",
} as const;

/** The most chords after the first that a chain of chromatic mediants is followed through. */
const LONGEST_CHAIN = 12;

/** The patterns heard here, as against the other successions heard elsewhere. */
const OWN_PATTERNS: readonly Pattern[] = [
  deceptiveProgression,
  dominantWithSubstitutedSixth,
  ...mediantPatterns,
];

/**
 * The successions from the chords and numerals near what changed, and, closed, those they gave before and no longer give.
 * Mediant chains are followed again from every chromatic mediant relationship, of which there are few.
 */
export function derivedSuccessions(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
  standing: KeyStanding = keysByStatus,
): readonly SuccessionHypothesis[] {
  const all = ofKinds(hypotheses, ["Chord", "Key", "Numeral", "Succession"]);
  const numerals = all.flatMap((each) =>
    each.kind === "Numeral" && isLive(each) ? [each] : [],
  );
  const chords = all.flatMap((each) =>
    each.kind === "Chord" && isLive(each) ? [each] : [],
  );
  const near = anchorsNear(
    [...numerals, ...chords],
    changes,
    withRanges(
      changedRanges(
        changes,
        hypotheses,
        (each) =>
          each.kind === "Numeral" ||
          each.kind === "Chord" ||
          each.kind === "Key",
        heard.eventIndex,
      ),
      standing.movedRanges,
    ),
  );
  const found = new Map<string, SuccessionHypothesis>();
  const add = (hypothesis: SuccessionHypothesis) =>
    found.set(hypothesis.id, hypothesis);
  const numeralsNear = numerals.filter((each) => near.has(each.id));
  for (const each of numeralSuccessions(
    heard,
    hypotheses,
    numeralsNear,
    standing,
  ))
    add(each);
  const pairs = mediantPairs(
    chords,
    near,
    startingAtFinder(hypotheses, "Chord"),
  );
  for (const each of mediantRelations(pairs)) add(each);
  const kept = rebuiltFrom(
    found,
    all.flatMap((each) =>
      each.kind === "Succession" && OWN_PATTERNS.includes(each.pattern)
        ? [each]
        : [],
    ),
    (each) => each.restsOn[0],
    near,
  );
  return [...kept, ...mediantChains(chromaticPairs(hypotheses, kept))];
}

function numeralSuccessions(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  numerals: readonly NumeralHypothesis[],
  standing: KeyStanding,
): readonly SuccessionHypothesis[] {
  // The numeral after one and the keys that hold both may have settled, so they are looked up by place.
  const numeralsStartingAt = startingAtFinder(hypotheses, "Numeral");
  const startingAt = (key: Key, event: number) =>
    numeralsStartingAt(event).filter((each) => keyId(each.key) === keyId(key));
  const isHeld = (first: NumeralHypothesis, second: NumeralHypothesis) =>
    meeting(hypotheses, ["Key"], first.start, second.start).some(
      (key) =>
        key.kind === "Key" &&
        isLive(key) &&
        keyId(key.key) === keyId(first.key) &&
        key.start <= first.start &&
        (key.end === undefined || key.end > second.start) &&
        standing.isHeardAt(key, first.start) &&
        standing.isHeardAt(key, second.start),
    );
  // A numeral and the next follow one another where one chord ends and the next begins, not where the bass moves within a chord.
  const chordStartOf = (numeral: NumeralHypothesis) =>
    hypotheses.get(numeral.chordId)?.start;
  return numerals.flatMap((first) => {
    const { end } = first;
    if (end === undefined || hypotheses.get(first.chordId)?.end !== end)
      return [];
    const next = startingAt(first.key, end).filter(
      (each) => chordStartOf(each) === end,
    );
    return next.flatMap((second) => [
      ...(isDeceptive(hypotheses, first, second) &&
      isTonicDenied(heard, hypotheses, second) &&
      !isTonicArrivedFirst(heard, hypotheses, second) &&
      isHeld(first, second)
        ? [deceptive(first, second)]
        : []),
      ...(isSubstitutedSixth(hypotheses, first, second)
        ? [substitutedSixth(first, second)]
        : []),
    ]);
  });
}

/**
 * Whether a dominant is followed by a chord in root position that is neither the tonic nor another dominant:
 * the bass must itself be denied the tonic, as it is where V moves to vi (Kostka, Payne & Almén, p. 147).
 * A triad in second inversion is no dominant arrival: a six-four chord does not stand in for a chord in root position or first inversion
 * (Kostka, Payne & Almén, p. 133).
 */
function isDeceptive(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  first: NumeralHypothesis,
  second: NumeralHypothesis,
) {
  const chord = hypotheses.get(first.chordId);
  const isSixFour =
    chord?.kind === "Chord" &&
    first.bassMember === 2 &&
    familyOf(chord.chord) === "Triad";
  const goal = hypotheses.get(second.chordId);
  const isGoalInRootPosition =
    goal?.kind === "Chord" && second.bassMember === 0;
  return (
    isDominantOfKey(first.numeral) &&
    !isSixFour &&
    isGoalInRootPosition &&
    !isTonicOfEitherMode(second.numeral) &&
    second.harmonicFunction !== "Dominant"
  );
}

/**
 * Whether the numeral is the key's tonic, or in a major key the minor tonic borrowed from the parallel minor.
 * Kostka, Payne & Almén count the minor tonic among the chords borrowed in major (p. 361), in passages whose tonal centre stays the same (p. 362),
 * and a borrowed chord keeps the function of the diatonic chord on its degree, since moving to the parallel mode does not change the tonic
 * (Burstein & Straus, pp. 391–392, 400). So a dominant moving to it reaches a tonic triad, and the move is not deceptive (Kostka, Payne & Almén, p. 262).
 */
function isTonicOfEitherMode(numeral: Numeral): boolean {
  return (
    isTonic(numeral) || (numeral.kind === "Borrowed" && numeral.degree === 1)
  );
}

/**
 * Whether a note heard of the chord after a dominant lies outside the key's tonic triad.
 * A deceptive progression is a dominant followed by something other than the tonic triad (Kostka, Payne & Almén, p. 262).
 * Where every note heard so far also belongs to the tonic triad, as where the tonic's third sounds alone, the notes have not yet shown
 * that something other than the tonic followed.
 */
function isTonicDenied(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  second: NumeralHypothesis,
): boolean {
  const chord = hypotheses.get(second.chordId);
  if (chord?.kind !== "Chord") return false;
  const tonic = pitchClassesOf({
    root: second.key.tonic,
    quality: second.key.mode,
  });
  return chord.memberIds.some((id) => {
    const note = noteOf(heard, id);
    return note !== undefined && !tonic.includes(note.pitchClass);
  });
}

/**
 * Whether the chord after a dominant was first heard as the key's tonic triad, its seventh entering only after the beat it arrived on,
 * so that the tonic triad may be offered behind it (see `behindTriadBeforeSeventh.ts`). This holds from the moment the seventh is struck, before the triad is offered.
 * A deceptive progression is a dominant followed by something other than the tonic triad (Kostka, Payne & Almén, p. 262).
 * A tonic that takes a minor seventh replaces the tonic, as V⁷/IV, only where the seventh sounds at the tonic's arrival (Caplin, *Cadence*, pp. 153, 157);
 * where the tonic triad arrives first, the arrival completes the authentic cadence and V⁷/IV begins a prolongation of the tonic after it (p. 533).
 */
function isTonicArrivedFirst(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  second: NumeralHypothesis,
): boolean {
  const chord = hypotheses.get(second.chordId);
  return (
    chord?.kind === "Chord" &&
    pitchClassOf(chord.chord.root) === pitchClassOf(second.key.tonic) &&
    behindTriadBeforeSeventh.offerOf(
      heard,
      chord,
      second.key,
      undefined,
      () => undefined,
    ) !== undefined
  );
}

function isSubstitutedSixth(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  first: NumeralHypothesis,
  second: NumeralHypothesis,
): boolean {
  const chord = hypotheses.get(first.chordId);
  if (chord?.kind !== "Chord") return false;
  const quality = first.key.mode === "Major" ? "Minor" : "Augmented";
  return (
    first.numeral.degree === 3 &&
    ["Diatonic", "Augmented"].includes(first.numeral.kind) &&
    chord.chord.quality === quality &&
    first.bassMember === 1 &&
    isTonic(second.numeral)
  );
}

function deceptive(
  first: NumeralHypothesis,
  second: NumeralHypothesis,
): SuccessionHypothesis {
  const key = keyName(first.key);
  return succession(deceptiveProgression, [first, second], {
    label: `${first.numeral.text}–${second.numeral.text} deceptive`,
    claim: `In ${key}, ${first.numeral.text} moves to ${second.numeral.text} where the tonic could have followed.`,
    layer: "Function",
    condition: successionConditions.deceptive,
  });
}

function substitutedSixth(
  first: NumeralHypothesis,
  second: NumeralHypothesis,
): SuccessionHypothesis {
  const key = keyName(first.key);
  return succession(dominantWithSubstitutedSixth, [first, second], {
    label: "V with substituted 6th",
    claim: `In ${key}, the chord that looks like ${first.numeral.text} is V with the sixth above its root in place of its fifth, resolving to ${second.numeral.text}.`,
    layer: "Function",
    condition: successionConditions.substitutedSixth,
  });
}

/** The chords near what changed, each with a chord that begins where it ends and whose root lies a third away. */
function mediantPairs(
  chords: readonly ChordHypothesis[],
  near: ReadonlySet<string>,
  startingAt: (event: number) => readonly ChordHypothesis[],
): readonly Pair[] {
  return chords.flatMap((first) =>
    first.end === undefined || !near.has(first.id)
      ? []
      : startingAt(first.end).flatMap((second) => {
          const pattern = mediantRelationOf(first.chord, second.chord);
          return pattern === undefined ? [] : [{ first, second, pattern }];
        }),
  );
}

function mediantRelations(
  pairs: readonly Pair[],
): readonly SuccessionHypothesis[] {
  return pairs.map(({ first, second, pattern }) =>
    succession(pattern, [first, second], {
      label: `${first.label}–${second.label}`,
      claim: `${first.label} and ${second.label} stand in a ${pattern.name.toLowerCase()}.`,
      layer: "Harmony",
      condition: successionConditions.mediant(pattern.name),
    }),
  );
}

/**
 * The chromatic mediant relationships heard, from those just found and those kept from before, in the order of their first chords.
 * Those that have settled are found by going back from the others through the chords that both rest on, as far as a chain can reach.
 */
function chromaticPairs(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  successions: readonly SuccessionHypothesis[],
): readonly Pair[] {
  const isChromatic = (each: Hypothesis | undefined) =>
    each?.kind === "Succession" && each.pattern === chromaticMediant;
  const listed = ofKinds(hypotheses, ["Succession"]).filter(isChromatic);
  const known = new Map(listed.map((each) => [each.id, each] as const));
  let current = [...listed, ...successions.filter(isChromatic)];
  for (let step = 0; step < LONGEST_CHAIN && current.length > 0; step++) {
    // Several relationships may go back to the same one, which is followed back only once.
    current = current.flatMap((each) =>
      dependentsOf(hypotheses, each.restsOn[0] ?? "").flatMap((id) => {
        const before = hypotheses.get(id);
        if (
          before === undefined ||
          !isChromatic(before) ||
          before.restsOn[1] !== each.restsOn[0] ||
          known.has(id)
        )
          return [];
        known.set(id, before);
        return [before];
      }),
    );
  }
  const latest = new Map(
    [
      ...inFirstSetOrder(hypotheses, [...known.values()]),
      ...successions,
    ].flatMap((each) =>
      isChromatic(each) && each.kind === "Succession"
        ? [[each.id, each] as const]
        : [],
    ),
  );
  const chordOf = (id: string | undefined) => {
    const chord = hypotheses.get(id ?? "");
    return chord?.kind === "Chord" ? chord : undefined;
  };
  return [...latest.values()]
    .flatMap((each) => {
      const first = chordOf(each.restsOn[0]);
      const second = chordOf(each.restsOn[1]);
      return isLive(each) && first !== undefined && second !== undefined
        ? [{ first, second, pattern: chromaticMediant }]
        : [];
    })
    .sort((one, other) => one.first.start - other.first.start);
}

type Pair = Readonly<{
  first: ChordHypothesis;
  second: ChordHypothesis;
  pattern: Pattern;
}>;

/** Three or more chords each a chromatic mediant of the one before, by the same interval and in the same mode. */
function mediantChains(
  pairs: readonly Pair[],
): readonly SuccessionHypothesis[] {
  const chromatic = pairs.filter((each) => each.pattern === chromaticMediant);
  const after = groupedBy(chromatic, (each) => each.first.id);
  const isSameStep = (one: Pair, other: Pair) =>
    stepOf(one) === stepOf(other) &&
    one.first.chord.quality === other.first.chord.quality;
  return chromatic.flatMap((start) => {
    const chain = [start.first, start.second];
    let last = start;
    for (;;) {
      const next = (after.get(last.second.id) ?? []).find((each) =>
        isSameStep(each, last),
      );
      if (next === undefined || chain.length > LONGEST_CHAIN) break;
      chain.push(next.second);
      last = next;
    }
    if (chain.length < 3) return [];
    return [
      succession(mediantChain, chain, {
        label: `Mediant chain ${chain.map((each) => symbolOf(each.chord)).join("–")}`,
        claim: `Each of ${chain.length} chords is a chromatic mediant of the one before, by the same interval.`,
        layer: "Harmony",
        condition: successionConditions.chain,
      }),
    ];
  });
}

/** How far the second chord's root lies above the first's, in semitones. */
function stepOf(pair: Pair): number {
  return modulo(
    pitchClassOf(pair.second.chord.root) - pitchClassOf(pair.first.chord.root),
    12,
  );
}

type Words = Readonly<{
  label: string;
  claim: string;
  layer: SuccessionHypothesis["layer"];
  condition: string;
}>;

function succession(
  pattern: Pattern,
  chain: readonly Hypothesis[],
  words: Words,
): SuccessionHypothesis {
  const first = chain[0] as Hypothesis;
  const last = chain.at(-1) as Hypothesis;
  return {
    kind: "Succession",
    id: `succession:${pattern.id}:${chain.map((each) => each.id).join(">")}`,
    layer: words.layer,
    label: words.label,
    claim: words.claim,
    pattern,
    start: first.start,
    end: last.end,
    status: statusAfter(last),
    fit: 1,
    restsOn: chain.map((each) => each.id),
    reasons: [
      { condition: successionConditions.follows, isMet: true, noteIds: [] },
      { condition: words.condition, isMet: true, noteIds: [], via: last.id },
    ],
  };
}

function groupedBy<Item>(
  items: readonly Item[],
  keyOf: (item: Item) => string,
): ReadonlyMap<string, readonly Item[]> {
  const groups = new Map<string, Item[]>();
  for (const item of items)
    groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
  return groups;
}
