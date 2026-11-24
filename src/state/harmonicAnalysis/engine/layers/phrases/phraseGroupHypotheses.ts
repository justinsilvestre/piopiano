/**
 * Kostka's groupings of more than two phrases, by the cadences that end them. A double period is two phrase pairs in turn,
 * the first ending with a half or imperfect authentic cadence and the second with a stronger one. A three-phrase period is three phrases in turn
 * with two unstable cadences and then a perfect authentic one, or one and then two. A phrase group is three phrases in turn that belong together,
 * two of them beginning alike, but whose last cadence is not the strongest, so that they form no period.
 */
import type {
  CadenceHypothesis,
  Hypothesis,
  PhraseHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  melodyFrom,
  SAME_IDEA,
  similarityOf,
} from "#state/harmonicAnalysis/engine/layers/phrases/melodicMatch.ts";
import { areComparableInLength } from "#state/harmonicAnalysis/engine/layers/phrases/phraseHypotheses.ts";
import {
  cadencesOf,
  endingOf,
  phrasesIn,
  phrasesLeadingTo,
} from "#state/harmonicAnalysis/engine/layers/phrases/phrasePairHypotheses.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  chainStartsNear,
  changedVersions,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import { phrase as singlePhrase } from "#state/harmonicAnalysis/patterns/cadence.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import {
  doublePeriod,
  type PhraseEnding,
  phraseGroup,
  threePhrasePeriod,
} from "#state/harmonicAnalysis/patterns/period.ts";

export const phraseGroupConditions = {
  doublePeriod:
    "The first pair ends with a half or imperfect authentic cadence, and the second with a stronger one.",
  threePhrase:
    "Two unstable cadences lead to a perfect authentic one, or one leads to two.",
  different: "The three phrases begin differently from one another.",
  together: "Two of the phrases begin alike.",
  notStrongest: "The last cadence is not the strongest.",
} as const;

/** How strong each ending is, from the half cadence up to the perfect authentic cadence. */
const STRENGTH = {
  Other: 0,
  Half: 1,
  ImperfectAuthentic: 2,
  PerfectAuthentic: 3,
} satisfies Record<PhraseEnding, number>;

const OWN_PATTERNS: readonly Pattern[] = [
  doublePeriod,
  threePhrasePeriod,
  phraseGroup,
];

/**
 * The groups from the phrases whose chains of three or four may pass through a phrase that changed, or one whose cadences changed,
 * and, closed, those they gave before and no longer give.
 */
export function derivedPhraseGroups(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
): readonly PhraseHypothesis[] {
  const all = ofKinds(hypotheses, ["Phrase"]);
  const phrases = phrasesLeadingTo(hypotheses, phrasesIn(all), 3);
  const startingAt = new Map<number, PhraseHypothesis[]>();
  const endingAt = new Map<number, PhraseHypothesis[]>();
  for (const each of phrases) {
    startingAt.set(each.start, [...(startingAt.get(each.start) ?? []), each]);
    if (each.end !== undefined)
      endingAt.set(each.end, [...(endingAt.get(each.end) ?? []), each]);
  }
  const isSingle = (each: Hypothesis): each is PhraseHypothesis =>
    each.kind === "Phrase" && each.pattern === singlePhrase;
  const touched = phrases.filter(
    (each) =>
      each.end === undefined ||
      each.end >= heard.eventIndex ||
      each.cadenceIds.some((id) => changes.has(id)),
  );
  const near = chainStartsNear(
    [...changedVersions(changes, hypotheses, isSingle), ...touched],
    (link) => endingAt.get(link.start) ?? [],
    changes,
    3,
  );
  const after = (phrase: PhraseHypothesis) =>
    phrase.end === undefined
      ? []
      : (startingAt.get(phrase.end) ?? []).filter((each) =>
          areComparableInLength(heard, [phrase, each]),
        );
  const strongest = (phrase: PhraseHypothesis) =>
    Math.max(
      0,
      ...cadencesOf(hypotheses, phrase).map((each) => STRENGTH[endingOf(each)]),
    );
  const weakest = (phrase: PhraseHypothesis) =>
    Math.min(
      3,
      ...cadencesOf(hypotheses, phrase)
        .map((each) => STRENGTH[endingOf(each)])
        .filter((each) => each > 0),
    );
  const hasEnding = (
    phrase: PhraseHypothesis,
    endings: readonly PhraseEnding[],
  ) =>
    cadencesOf(hypotheses, phrase).some((each: CadenceHypothesis) =>
      endings.includes(endingOf(each)),
    );
  const openings = new Map(
    phrases.map((each) => [each.id, openingOf(heard, each)] as const),
  );
  const isAlike = (one: PhraseHypothesis, other: PhraseHypothesis) =>
    similarityOf(openings.get(one.id) ?? [], openings.get(other.id) ?? []) >=
    SAME_IDEA;
  const found = new Map<string, PhraseHypothesis>();
  const add = (hypothesis: PhraseHypothesis) =>
    found.set(hypothesis.id, hypothesis);
  for (const first of phrases.filter((each) => near.has(each.id)))
    for (const second of after(first))
      for (const third of after(second)) {
        const chain = [first, second, third] as const;
        if (!areComparableInLength(heard, chain)) continue;
        const unstable = (phrase: PhraseHypothesis) =>
          hasEnding(phrase, ["Half", "ImperfectAuthentic"]);
        const final = (phrase: PhraseHypothesis) =>
          hasEnding(phrase, ["PerfectAuthentic"]);
        const isThreePhrase =
          unstable(first) &&
          final(third) &&
          (unstable(second) || final(second));
        const isDifferent =
          !isAlike(first, second) &&
          !isAlike(second, third) &&
          !isAlike(first, third);
        if (isThreePhrase)
          add(
            groupOf(threePhrasePeriod, chain, [
              { condition: phraseGroupConditions.threePhrase, isMet: true },
              {
                condition: phraseGroupConditions.different,
                isMet: isDifferent,
              },
            ]),
          );
        const isTogether =
          isAlike(first, second) ||
          isAlike(second, third) ||
          isAlike(first, third);
        if (
          !isThreePhrase &&
          isTogether &&
          strongest(third) <= Math.max(strongest(first), strongest(second))
        )
          add(
            groupOf(phraseGroup, chain, [
              { condition: phraseGroupConditions.together, isMet: true },
              { condition: phraseGroupConditions.notStrongest, isMet: true },
            ]),
          );
        for (const fourth of after(third))
          if (
            areComparableInLength(heard, [...chain, fourth]) &&
            unstable(second) &&
            strongest(fourth) > weakest(second)
          )
            add(
              groupOf(
                doublePeriod,
                [first, second, third, fourth],
                [
                  {
                    condition: phraseGroupConditions.doublePeriod,
                    isMet: true,
                  },
                ],
              ),
            );
      }
  return rebuiltFrom(
    found,
    all.flatMap((each) =>
      each.kind === "Phrase" && OWN_PATTERNS.includes(each.pattern)
        ? [each]
        : [],
    ),
    (each) => each.restsOn[0],
    near,
  );
}

function openingOf(heard: Heard, phrase: PhraseHypothesis) {
  const event = heard.events[phrase.start];
  return event === undefined
    ? []
    : melodyFrom(heard, event.onset, event.measureLength);
}

function groupOf(
  pattern: Pattern,
  phrases: readonly PhraseHypothesis[],
  conditions: readonly Readonly<{ condition: string; isMet: boolean }>[],
): PhraseHypothesis {
  const first = phrases[0] as PhraseHypothesis;
  const last = phrases.at(-1) as PhraseHypothesis;
  const met = conditions.filter((each) => each.isMet).length;
  return {
    kind: "Phrase",
    id: `${pattern.id}:${phrases.map((each) => each.id).join(">")}`,
    layer: "Phrase",
    label: pattern.name,
    claim: `${phrases.length} phrases heard together as a ${pattern.name.toLowerCase()}.`,
    pattern,
    start: first.start,
    end: last.end,
    status: last.status,
    // A partly met definition is scored by the share of its conditions met, a choice of the analysis, not from a source.
    fit: met / conditions.length,
    restsOn: phrases.map((each) => each.id),
    reasons: conditions.map((each) => ({ ...each, noteIds: [] })),
    cadenceIds: phrases.flatMap((each) => each.cadenceIds),
    goal: last.goal,
  };
}
