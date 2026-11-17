/**
 * Progressions. A progression opens where a tonic chord is followed, span to span in one key, by a chord of the function that comes next in it,
 * and goes on as further chords follow: one of the same function extends the current step, and one of the next function completes it.
 * It closes once a chord of any other function follows. A tonic six-four heard as cadential counts as dominant, with the V it leads to.
 * Only chords where one ends and the next begins are chained, so there are no more chains than there are such successions of spans.
 */

import { type Comparable, compare } from "#core/compare.ts";
import {
  changedSixFours,
  numeralsWithFunctions,
} from "#state/harmonicAnalysis/engine/functionInProgression.ts";
import type {
  Hypothesis,
  NumeralHypothesis,
  ProgressionHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  chainStartsNear,
  changedVersions,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import type { Changes } from "#state/harmonicAnalysis/engine/revision.ts";
import type { HarmonicFunction } from "#state/harmonicAnalysis/patterns/harmonicFunction.ts";
import {
  type Key,
  keyId,
  keyName,
} from "#state/harmonicAnalysis/patterns/key.ts";
import {
  entryOfShape,
  progressionConditions,
  progressionEntries,
  progressionFit,
  type Shape,
  stepsMatched,
} from "#state/harmonicAnalysis/patterns/progression.ts";

/** The most chords one chain takes in, so that a long run of chords of one function cannot make chains without end. */
const LONGEST_CHAIN = 12;

type Chain = Readonly<{
  numerals: readonly NumeralHypothesis[];
  functions: readonly HarmonicFunction[];
  /** Whether a chord follows the last one without fitting the progression. */
  isBroken: boolean;
}>;

/**
 * The progressions from the tonics whose chains may pass through or reach a numeral that changed.
 * Those tonics are found by going back from each change through the numerals of the same key, as far as a chain goes.
 */
export function derivedProgressions(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
): readonly ProgressionHypothesis[] {
  const numerals = numeralsWithFunctions(hypotheses);
  const startingAt = new Map<string, NumeralHypothesis[]>();
  const endingAt = new Map<string, NumeralHypothesis[]>();
  for (const numeral of numerals) {
    const place = placeOf(numeral.key, numeral.start);
    startingAt.set(place, [...(startingAt.get(place) ?? []), numeral]);
    if (numeral.end === undefined) continue;
    const end = placeOf(numeral.key, numeral.end);
    endingAt.set(end, [...(endingAt.get(end) ?? []), numeral]);
  }
  const next = (numeral: NumeralHypothesis) =>
    numeral.end === undefined
      ? []
      : (startingAt.get(placeOf(numeral.key, numeral.end)) ?? []);
  const near = chainStartsNear(
    [
      ...changedVersions(
        changes,
        hypotheses,
        (each): each is NumeralHypothesis => each.kind === "Numeral",
      ),
      ...changedSixFours(changes, hypotheses),
    ],
    (link) => endingAt.get(placeOf(link.key, link.start)) ?? [],
    changes,
    LONGEST_CHAIN,
  );
  return numerals
    .filter((first) => first.harmonicFunction === "Tonic" && near.has(first.id))
    .flatMap((first) =>
      progressionEntries.flatMap(({ shape }) => {
        const best = bestChain(shape, first, next);
        return best === undefined ? [] : [opened(shape, best)];
      }),
    );
}

/**
 * The chain from the tonic that goes furthest through the progression, if any goes beyond the tonic.
 * A chain counts once it can go no further: once it is complete or broken off, or its last chord has none after it yet.
 */
function bestChain(
  shape: Shape,
  first: NumeralHypothesis,
  next: (numeral: NumeralHypothesis) => readonly NumeralHypothesis[],
): Chain | undefined {
  let best: Chain | undefined;
  const visit = (chain: Chain) => {
    const following = isFinished(shape, chain)
      ? []
      : next(chain.numerals.at(-1) as NumeralHypothesis);
    for (const numeral of following) visit(continued(shape, chain, numeral));
    if (following.length > 0 || chain.functions.length < 2) return;
    if (best === undefined || isBetter(chain, best)) best = chain;
  };
  visit({ numerals: [first], functions: ["Tonic"], isBroken: false });
  return best;
}

function isFinished(shape: Shape, chain: Chain): boolean {
  return (
    chain.isBroken ||
    chain.functions.length === entryOfShape(shape).functions.length ||
    chain.numerals.length >= LONGEST_CHAIN
  );
}

/** The chain with the numeral after it: taken in if it fits the progression, and broken off if not. */
function continued(
  shape: Shape,
  chain: Chain,
  numeral: NumeralHypothesis,
): Chain {
  const fn = numeral.harmonicFunction as HarmonicFunction;
  const isAllowed = entryOfShape(shape).allows?.[fn]?.(numeral.numeral) ?? true;
  const functions =
    fn === chain.functions.at(-1) ? chain.functions : [...chain.functions, fn];
  if (!isAllowed || stepsMatched(shape, functions) === undefined)
    return { ...chain, isBroken: true };
  return { numerals: [...chain.numerals, numeral], functions, isBroken: false };
}

/**
 * A chain that goes further through the progression is better; between equals, one that takes in a later chord.
 * Between chains that end on the same chord, one broken off is better, since a chord does follow it
 * where the other hears it still going on.
 */
function isBetter(chain: Chain, than: Chain): boolean {
  return compare(rankOf(chain), rankOf(than)) > 0;
}

function rankOf(chain: Chain): Comparable {
  const last = chain.numerals.at(-1) as NumeralHypothesis;
  return [chain.functions.length, last.start, chain.isBroken ? 1 : 0];
}

function opened(shape: Shape, chain: Chain): ProgressionHypothesis {
  const entry = entryOfShape(shape);
  const [first] = chain.numerals as readonly [NumeralHypothesis];
  const last = chain.numerals.at(-1) as NumeralHypothesis;
  const isComplete = chain.functions.length === entry.functions.length;
  const key = keyName(first.key);
  const reasons: readonly Reason[] = [
    {
      condition: progressionConditions.inOrder,
      isMet: true,
      noteIds: [],
      via: last.id,
    },
    {
      condition: progressionConditions.functions(
        chain.functions.length,
        entry.functions.length,
      ),
      isMet: isComplete,
      ...(isComplete || chain.isBroken ? {} : { isPending: true }),
      noteIds: [],
    },
  ];
  return {
    kind: "Progression",
    id: `progression:${shape}:${first.id}`,
    layer: "Phrase",
    label: `${entry.symbol} in ${key}`,
    claim: `In ${key}, the chords move ${chain.functions.map((each) => each.toLowerCase()).join(", then ")}${isComplete ? "." : ", so far."}`,
    pattern: entry,
    start: first.start,
    end: isComplete || chain.isBroken ? last.end : undefined,
    status:
      chain.isBroken && !isComplete
        ? "Closed"
        : isComplete && last.end !== undefined
          ? "Ended"
          : "Open",
    fit: progressionFit(shape, chain.functions.length),
    restsOn: chain.numerals.map((each) => each.id),
    reasons,
    shape,
    key: first.key,
  };
}

function placeOf(key: Key, eventIndex: number): string {
  return `${keyId(key)}@${eventIndex}`;
}
