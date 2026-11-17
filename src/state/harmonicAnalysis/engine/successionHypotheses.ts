/**
 * Patterns of one chord following another, span to span. A deceptive progression opens where a dominant of a key the analysis holds
 * through both chords, and hears where each begins (see `keyStanding.ts`), is followed by a chord other than the tonic triad and not by more dominant harmony; a mediant relationship where two chords whose roots are a third apart follow one another,
 * and a mediant chain where the same chromatic mediant relationship follows again. A dominant with a substituted sixth is heard
 * where a iii⁶ in major, or III⁺⁶ in minor, over the fifth degree goes to I. Each closes once the chords it rests on no longer allow it.
 */

import { statusAfter } from "#state/harmonicAnalysis/engine/derived.ts";
import type {
  ChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
  SuccessionHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type KeyStanding,
  keysByStatus,
} from "#state/harmonicAnalysis/engine/keyStanding.ts";
import {
  anchorsNear,
  changedRanges,
  rebuiltFrom,
  withRanges,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import {
  modulo,
  pitchClassOf,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import { deceptiveProgression } from "#state/harmonicAnalysis/patterns/cadence.ts";
import { familyOf, symbolOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import { dominantWithSubstitutedSixth } from "#state/harmonicAnalysis/patterns/dominantWithSubstitutedSixth.ts";
import { keyId, keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  chromaticMediant,
  mediantChain,
  mediantPatterns,
  mediantRelationOf,
} from "#state/harmonicAnalysis/patterns/mediant.ts";
import {
  isDominantOfKey,
  isTonic,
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
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
  latest: number,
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
        latest,
      ),
      standing.movedRanges,
    ),
  );
  const found = new Map<string, SuccessionHypothesis>();
  const add = (hypothesis: SuccessionHypothesis) =>
    found.set(hypothesis.id, hypothesis);
  for (const each of numeralSuccessions(hypotheses, numerals, near, standing))
    add(each);
  const pairs = mediantPairs(chords, near);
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
  hypotheses: ReadonlyMap<string, Hypothesis>,
  numerals: readonly NumeralHypothesis[],
  near: ReadonlySet<string>,
  standing: KeyStanding,
): readonly SuccessionHypothesis[] {
  const startingAt = groupedBy(
    numerals,
    (each) => `${keyId(each.key)}@${each.start}`,
  );
  const keys = ofKinds(hypotheses, [
    "Chord",
    "Key",
    "Numeral",
    "Succession",
  ]).flatMap((each) => (each.kind === "Key" && isLive(each) ? [each] : []));
  const isHeld = (first: NumeralHypothesis, second: NumeralHypothesis) =>
    keys.some(
      (key) =>
        keyId(key.key) === keyId(first.key) &&
        key.start <= first.start &&
        (key.end === undefined || key.end > second.start) &&
        standing.isHeardAt(key, first.start) &&
        standing.isHeardAt(key, second.start),
    );
  return numerals.flatMap((first) => {
    if (first.end === undefined || !near.has(first.id)) return [];
    const next = startingAt.get(`${keyId(first.key)}@${first.end}`) ?? [];
    return next.flatMap((second) => [
      ...(isDeceptive(hypotheses, first, second) && isHeld(first, second)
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
    chord.bassMember === 2 &&
    familyOf(chord.chord) === "Triad";
  const goal = hypotheses.get(second.chordId);
  const isGoalInRootPosition = goal?.kind === "Chord" && goal.bassMember === 0;
  return (
    isDominantOfKey(first.numeral) &&
    !isSixFour &&
    isGoalInRootPosition &&
    !isTonic(second.numeral) &&
    second.harmonicFunction !== "Dominant"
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
    chord.bassMember === 1 &&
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
): readonly Pair[] {
  const startingAt = groupedBy(chords, (each) => String(each.start));
  return chords.flatMap((first) =>
    first.end === undefined || !near.has(first.id)
      ? []
      : (startingAt.get(String(first.end)) ?? []).flatMap((second) => {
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

/** The chromatic mediant relationships heard, from those just found and those kept from before, in the order of their first chords. */
function chromaticPairs(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  successions: readonly SuccessionHypothesis[],
): readonly Pair[] {
  const latest = new Map(
    [...hypotheses.values(), ...successions].flatMap((each) =>
      each.kind === "Succession" && each.pattern === chromaticMediant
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
      if (next === undefined || chain.length > 12) break;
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
