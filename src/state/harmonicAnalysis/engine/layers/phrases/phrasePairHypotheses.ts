/**
 * Phrase pairs and periods. Two phrases make a pair where the second begins as the first ends. The cadences that end them decide what the pair is:
 * a period where an unstable cadence is answered by a perfect authentic one, a pair that is not a period where the first is a perfect authentic cadence
 * or the second a half cadence, and otherwise just a phrase pair. The two cadences are taken in one key, or in two keys a modulation joins.
 * A period is heard as well as its antecedent and consequent, and as parallel, sequential or contrasting by how the two phrases begin.
 */

import { startingAtFinder } from "#state/harmonicAnalysis/engine/collections/placeLookup.ts";
import type {
  CadenceHypothesis,
  Hypothesis,
  PhraseHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  DIFFERENT_IDEA,
  isTransposed,
  openingAt,
  SAME_IDEA,
  similarityOf,
} from "#state/harmonicAnalysis/engine/layers/phrases/melodicMatch.ts";
import { areComparableInLength } from "#state/harmonicAnalysis/engine/layers/phrases/phraseHypotheses.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  changedRanges,
  changedVersions,
  meetsAny,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  dependentsOf,
  keysNamed,
  ofKinds,
  Revision,
} from "#state/harmonicAnalysis/engine/revision.ts";
import {
  imperfectAuthenticCadence,
  invertedImperfectAuthenticCadence,
  leadingToneImperfectAuthenticCadence,
  perfectAuthenticCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import {
  antecedent,
  consequent,
  contrastingPeriod,
  type PhraseEnding,
  parallelPeriod,
  period,
  periodPatterns,
  phrasePair,
  phrasePairNotPeriod,
  phrasePairOf,
  sequentialPeriod,
} from "#state/harmonicAnalysis/patterns/period.ts";

export const phrasePairConditions = {
  follows: "The second phrase begins where the first ends.",
  cadences: (first: string, second: string) =>
    `The first phrase ends with ${first}, the second with ${second}.`,
  openings: "The two phrases' openings compare as the kind of period says.",
} as const;

/** A cadence's name as it reads within a sentence, such as "a half cadence in C major". */
function withArticle(name: string): string {
  const article = /^[aeiou]/i.test(name) ? "an" : "a";
  return `${article} ${name.charAt(0).toLowerCase()}${name.slice(1)}`;
}

/** The patterns of hypotheses made here, as against the phrase patterns heard elsewhere. */
const OWN_PATTERNS: readonly Pattern[] = [
  phrasePair,
  period,
  phrasePairNotPeriod,
  antecedent,
  consequent,
  parallelPeriod,
  sequentialPeriod,
  contrastingPeriod,
];

/** How specific each pattern a pair may be heard as is, so that the most specific pattern its cadences allow is kept. */
const SPECIFICITY = [period, phrasePairNotPeriod, phrasePair];

/**
 * The pairs from the phrases near what changed, each with the phrase after it, and, closed, those they gave before and no longer give.
 * A change of modulations bears on every pair, since it decides which keys are joined.
 */
export function derivedPhrasePairs(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
): readonly PhraseHypothesis[] {
  const all = ofKinds(hypotheses, ["Phrase"]);
  const phrases = phrasesLeadingTo(hypotheses, phrasesIn(all), 1);
  const startingAt = new Map<number, PhraseHypothesis[]>();
  for (const each of phrases)
    startingAt.set(each.start, [...(startingAt.get(each.start) ?? []), each]);
  const isJoined = joinedKeys(hypotheses);
  const ranges = changedRanges(
    changes,
    hypotheses,
    (each) =>
      each.kind === "Phrase" ||
      each.kind === "Cadence" ||
      each.kind === "Chord",
    heard.eventIndex,
  );
  const isModulationChanged =
    changedVersions(changes, hypotheses, (each) => each.kind === "Modulation")
      .length > 0;
  const near = new Set(changes.keys());
  for (const first of phrases) {
    const seconds = startingAt.get(first.end ?? -1) ?? [];
    const end = Math.max(
      first.end ?? Number.POSITIVE_INFINITY,
      ...seconds.map((each) => each.end ?? Number.POSITIVE_INFINITY),
    );
    if (isModulationChanged || meetsAny(ranges, [first.start - 1, end + 1]))
      near.add(first.id);
  }
  const found = new Map<string, PhraseHypothesis>();
  for (const first of phrases) {
    if (first.end === undefined || !near.has(first.id)) continue;
    for (const second of startingAt.get(first.end) ?? [])
      if (areComparableInLength(heard, [first, second]))
        for (const each of pairHypotheses(heard, hypotheses, isJoined, [
          first,
          second,
        ]))
          found.set(each.id, each);
  }
  const isOwn = (each: Hypothesis): each is PhraseHypothesis =>
    each.kind === "Phrase" && OWN_PATTERNS.includes(each.pattern);
  // A part of a pair, or the kind of period it is, rests first on the pair, which rests first on the pair's first phrase.
  const firstOf = (each: PhraseHypothesis): string | undefined => {
    const [id] = each.restsOn;
    const pair = found.get(id ?? "") ?? hypotheses.get(id ?? "");
    return pair !== undefined && isOwn(pair) ? pair.restsOn[0] : id;
  };
  return rebuiltFrom(found, all.filter(isOwn), firstOf, near);
}

/**
 * The phrases given, with the live phrases heard to their cadences, settled or not, that end where one of them begins,
 * and so on back for the given number of steps: the phrases a chain of phrases ending with one of those given may pass through.
 */
export function phrasesLeadingTo(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  phrases: readonly PhraseHypothesis[],
  steps: number,
): readonly PhraseHypothesis[] {
  if (!(hypotheses instanceof Revision)) return phrases;
  const settled = new Map<string, PhraseHypothesis>();
  let reached = phrases;
  for (let step = 0; step < steps; step++) {
    reached = [...new Set(reached.map((each) => each.start))].flatMap((start) =>
      phrasesIn(hypotheses.settledEndingAt("Phrase", start)).filter(
        (each) => !settled.has(each.id),
      ),
    );
    for (const each of reached) settled.set(each.id, each);
  }
  return settled.size === 0
    ? phrases
    : hypotheses.inFirstSetOrder([...phrases, ...settled.values()]);
}

export function phrasesIn(
  all: readonly Hypothesis[],
): readonly PhraseHypothesis[] {
  return all.flatMap((each) =>
    each.kind === "Phrase" && isLive(each) && each.pattern.id === "phrase"
      ? [each]
      : [],
  );
}

/**
 * Whether two keys are the same, or a live modulation leads from the first to the second.
 * The modulations may have settled, so they are found through the keys of the first key that they rest on.
 */
function joinedKeys(hypotheses: ReadonlyMap<string, Hypothesis>) {
  const known = new Map<string, boolean>();
  const isModulated = (from: string, to: string) =>
    keysNamed(hypotheses, from).some((key) =>
      dependentsOf(hypotheses, key.id).some((id) => {
        const each = hypotheses.get(id);
        return (
          each?.kind === "Modulation" &&
          isLive(each) &&
          each.restsOn[0] === key.id &&
          keyId(each.to) === to
        );
      }),
    );
  return (first: CadenceHypothesis, second: CadenceHypothesis) => {
    const [from, to] = [keyId(first.key), keyId(second.key)];
    if (from === to) return true;
    const pair = `${from}>${to}`;
    const found = known.get(pair) ?? isModulated(from, to);
    known.set(pair, found);
    return found;
  };
}

/** The phrase ending a cadence gives, by its pattern. */
export function endingOf(cadence: CadenceHypothesis): PhraseEnding {
  if (cadence.pattern === perfectAuthenticCadence) return "PerfectAuthentic";
  if (
    [
      imperfectAuthenticCadence,
      invertedImperfectAuthenticCadence,
      leadingToneImperfectAuthenticCadence,
    ].includes(cadence.pattern)
  )
    return "ImperfectAuthentic";
  return cadence.cadence === "Half" || cadence.cadence === "Phrygian"
    ? "Half"
    : "Other";
}

export function cadencesOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  phrase: PhraseHypothesis,
): readonly CadenceHypothesis[] {
  return phrase.cadenceIds.flatMap((id) => {
    const cadence = hypotheses.get(id);
    return cadence?.kind === "Cadence" ? [cadence] : [];
  });
}

/** The most specific pattern a pair of phrases matches, and the cadences of the two phrases that make the match. */
type PairMatch = Readonly<{
  pattern: Pattern;
  cadences: readonly CadenceHypothesis[];
}>;

function bestMatchOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isJoined: (first: CadenceHypothesis, second: CadenceHypothesis) => boolean,
  [first, second]: readonly [PhraseHypothesis, PhraseHypothesis],
): PairMatch {
  const matches = cadencesOf(hypotheses, first).flatMap((one) =>
    cadencesOf(hypotheses, second).flatMap((other) =>
      isJoined(one, other)
        ? [
            {
              pattern: phrasePairOf(endingOf(one), endingOf(other)),
              cadences: [one, other],
            },
          ]
        : [],
    ),
  );
  for (const pattern of SPECIFICITY) {
    const match = matches.find((each) => each.pattern === pattern);
    if (match !== undefined) return match;
  }
  return { pattern: phrasePair, cadences: [] };
}

function pairHypotheses(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isJoined: (first: CadenceHypothesis, second: CadenceHypothesis) => boolean,
  phrases: readonly [PhraseHypothesis, PhraseHypothesis],
): readonly PhraseHypothesis[] {
  const match = bestMatchOf(hypotheses, isJoined, phrases);
  const pair = pairOf(match, phrases);
  if (match.pattern !== period) return [pair];
  const [first, second] = phrases;
  const kind = periodKindOf(heard, hypotheses, phrases);
  return [
    pair,
    partOf(
      antecedent,
      first,
      pair,
      "The first phrase of the period, ending unstably.",
    ),
    partOf(
      consequent,
      second,
      pair,
      "The second phrase of the period, answering with a perfect authentic cadence.",
    ),
    ...(kind === undefined ? [] : [kindOf(kind, pair)]),
  ];
}

const NAMES = new Map(
  periodPatterns.map((each) => [each, each.name.toLowerCase()] as const),
);

function pairOf(
  match: PairMatch,
  [first, second]: readonly [PhraseHypothesis, PhraseHypothesis],
): PhraseHypothesis {
  const [one, other] = match.cadences;
  return {
    kind: "Phrase",
    id: `phrase-pair:${first.id}>${second.id}`,
    layer: "Phrase",
    label: match.pattern.name,
    claim: `Two phrases heard as a ${NAMES.get(match.pattern) ?? "phrase pair"}.`,
    pattern: match.pattern,
    start: first.start,
    end: second.end,
    status: second.status,
    // The half is a choice of the analysis, not from a source.
    fit: one === undefined ? 1 / 2 : 1,
    restsOn: [first.id, second.id, ...match.cadences.map((each) => each.id)],
    reasons: [
      { condition: phrasePairConditions.follows, isMet: true, noteIds: [] },
      {
        condition: phrasePairConditions.cadences(
          withArticle(one?.label ?? "cadence"),
          withArticle(other?.label ?? "cadence"),
        ),
        isMet: one !== undefined,
        noteIds: [],
      },
    ],
    cadenceIds: match.cadences.map((each) => each.id),
    goal: second.goal,
  };
}

function partOf(
  pattern: Pattern,
  phrase: PhraseHypothesis,
  pair: PhraseHypothesis,
  claim: string,
): PhraseHypothesis {
  return {
    ...pair,
    id: `${pattern.id}:${pair.id}`,
    label: pattern.name,
    claim,
    pattern,
    start: phrase.start,
    end: phrase.end,
    status: phrase.status,
    restsOn: [pair.id, phrase.id],
  };
}

type PeriodKind = Readonly<{ pattern: Pattern; fit: number }>;

/**
 * Parallel where the second phrase begins as the first did, sequential where it begins with the first's opening transposed over other harmony,
 * and contrasting where it begins otherwise. Each phrase's opening is its first measure of melody.
 */
function periodKindOf(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  [first, second]: readonly [PhraseHypothesis, PhraseHypothesis],
): PeriodKind | undefined {
  const [one, other] = [
    openingAt(heard, first.start),
    openingAt(heard, second.start),
  ];
  const similarity = similarityOf(one, other);
  if (similarity < DIFFERENT_IDEA)
    return { pattern: contrastingPeriod, fit: 1 - similarity };
  if (similarity < SAME_IDEA) return undefined;
  if (!isTransposed(one, other))
    return { pattern: parallelPeriod, fit: similarity };
  return hasSameHarmony(hypotheses, first.start, second.start)
    ? undefined
    : { pattern: sequentialPeriod, fit: similarity };
}

/** Whether a chord heard at one event is heard at the other too. */
function hasSameHarmony(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  one: number,
  other: number,
): boolean {
  const startingAt = startingAtFinder(hypotheses, "Chord");
  const chordsAt = (event: number) =>
    new Set(startingAt(event).map((each) => each.label));
  const atOther = chordsAt(other);
  return [...chordsAt(one)].some((each) => atOther.has(each));
}

function kindOf(kind: PeriodKind, pair: PhraseHypothesis): PhraseHypothesis {
  return {
    ...pair,
    id: `${kind.pattern.id}:${pair.id}`,
    label: kind.pattern.name,
    claim: `The period's two phrases begin ${
      kind.pattern === parallelPeriod
        ? "alike"
        : kind.pattern === sequentialPeriod
          ? "alike, the second transposed over other harmony"
          : "differently"
    }.`,
    pattern: kind.pattern,
    fit: kind.fit,
    restsOn: [pair.id],
    reasons: [
      {
        condition: phrasePairConditions.openings,
        isMet: true,
        noteIds: [],
        via: pair.id,
      },
    ],
  };
}
