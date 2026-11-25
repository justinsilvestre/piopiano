/**
 * Progressions. A progression opens where a tonic chord is followed, span to span in one key, by a chord of the function that comes next in it,
 * and goes on as further chords follow: one of the same function extends the current step, and one of the next function completes it.
 * It closes once a chord follows that it cannot take in: one of another function, one of none of its functions, one not heard in its key,
 * or one that does not begin where its last chord ends, since its chords follow one another and are tonic, subdominant and dominant chords of one key (Burstein and Straus, p. 115).
 * A tonic six-four heard as cadential counts as dominant, with the V it leads to.
 * Only chords where one ends and the next begins are chained, so there are no more chains than there are such successions of spans.
 */

import { type Comparable, compare } from "#core/compare.ts";
import { isOfChordFoundElsewhere } from "#state/harmonicAnalysis/engine/collections/placeLookup.ts";
import {
  type Hypothesis,
  isLive,
  type NumeralHypothesis,
  type ProgressionHypothesis,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  changedSixFours,
  withFunctions,
} from "#state/harmonicAnalysis/engine/layers/numerals/functionInProgression.ts";
import {
  chainStartsNear,
  changedVersions,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  inFirstSetOrder,
  meeting,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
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
  /** Whether a chord follows the last one without fitting the progression, or no chord that fits it can follow. */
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
  const isFoundElsewhere = foundElsewhereFinder(hypotheses);
  // A chain may reach numerals that have settled, so the numerals around one are looked up by place.
  const numeralsAround = numeralsAroundFinder(hypotheses, isFoundElsewhere);
  const numeralsAt = (
    key: Key,
    event: number,
    isAt: (each: NumeralHypothesis) => boolean,
  ) =>
    numeralsAround(event).filter(
      (each) => keyId(each.key) === keyId(key) && isAt(each),
    );
  // A numeral of the same chord over a new bass goes on with that chord, so the chain passes over it to the chord that follows.
  // Any other numeral follows only where its chord begins.
  const sameChordAfter = (numeral: NumeralHypothesis) => {
    const { end } = numeral;
    return end === undefined
      ? []
      : numeralsAt(
          numeral.key,
          end,
          (each) => each.start === end && each.chordId === numeral.chordId,
        );
  };
  const next = (numeral: NumeralHypothesis): readonly NumeralHypothesis[] => {
    const { end } = numeral;
    if (end === undefined) return [];
    const within = sameChordAfter(numeral);
    return within.length > 0
      ? within.flatMap(next)
      : numeralsAt(
          numeral.key,
          end,
          (each) =>
            each.start === end && hypotheses.get(each.chordId)?.start === end,
        );
  };
  let latest: number | undefined;
  const latestChordStart = () => {
    latest ??= latestChordStartOf(hypotheses);
    return latest;
  };
  const isFollowed = (numeral: NumeralHypothesis): boolean => {
    const { end } = numeral;
    if (end === undefined) return false;
    const within = sameChordAfter(numeral);
    return within.length > 0
      ? within.every(isFollowed)
      : latestChordStart() >= end;
  };
  const following = { next, isFollowed };
  const near = chainStartsNear(
    [
      ...changedVersions(
        changes,
        hypotheses,
        (each): each is NumeralHypothesis => each.kind === "Numeral",
      ),
      ...changedSixFours(changes, hypotheses),
    ],
    (link) =>
      numeralsAt(link.key, link.start, (each) => each.end === link.start),
    changes,
    LONGEST_CHAIN,
  );
  const firsts = withFunctions(
    hypotheses,
    inFirstSetOrder(
      hypotheses,
      [...near, ...openChainStarts(hypotheses)].flatMap((id) => {
        const each = hypotheses.get(id);
        return each?.kind === "Numeral" && !isFoundElsewhere(each)
          ? [each]
          : [];
      }),
    ),
  );
  return firsts
    .filter((first) => first.harmonicFunction === "Tonic")
    .flatMap((first) =>
      progressionEntries.flatMap(({ shape }) => {
        const best = bestChain(shape, first, following);
        return best === undefined ? [] : [opened(shape, best)];
      }),
    );
}

/** Where the latest chord heard begins, among the chords not yet settled. */
function latestChordStartOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): number {
  return Math.max(
    Number.NEGATIVE_INFINITY,
    ...ofKinds(hypotheses, ["Chord"]).flatMap((each) =>
      isLive(each) ? [each.start] : [],
    ),
  );
}

/** The first numerals of the progressions still going on, which a chord heard after their last one may break off. */
function openChainStarts(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly string[] {
  return ofKinds(hypotheses, ["Progression"]).flatMap((each) =>
    each.status === "Open" && each.end === undefined
      ? each.restsOn.slice(0, 1)
      : [],
  );
}

/**
 * Finds the live numerals, settled or not, whose spans meet an event, each holding its function in a progression,
 * leaving out those of a chord offered behind where the same chord is found as a chord of its own.
 */
function numeralsAroundFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isFoundElsewhere: (numeral: NumeralHypothesis) => boolean,
): (event: number) => readonly NumeralHypothesis[] {
  const known = new Map<number, readonly NumeralHypothesis[]>();
  return (event) => {
    const found =
      known.get(event) ??
      withFunctions(
        hypotheses,
        meeting(hypotheses, ["Numeral"], event, event).flatMap((each) =>
          each.kind === "Numeral" && !isFoundElsewhere(each) ? [each] : [],
        ),
      );
    known.set(event, found);
    return found;
  };
}

/** Finds whether a numeral's chord is offered behind another where the same chord is found as a chord of its own, once for each chord. */
function foundElsewhereFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (numeral: NumeralHypothesis) => boolean {
  const known = new Map<string, boolean>();
  return (numeral) => {
    const found =
      known.get(numeral.chordId) ??
      isOfChordFoundElsewhere(hypotheses, numeral);
    known.set(numeral.chordId, found);
    return found;
  };
}

/** The numerals that follow one in its key, and whether a chord has been heard beginning after its chord ends. */
type Following = Readonly<{
  next: (numeral: NumeralHypothesis) => readonly NumeralHypothesis[];
  isFollowed: (numeral: NumeralHypothesis) => boolean;
}>;

/**
 * The chain from the tonic that goes furthest through the progression, if any goes beyond the tonic.
 * A chain counts once it can go no further: once it is complete or broken off, or its last chord has none after it yet.
 * A chain is broken off too where a chord has been heard beginning after its last one ends and none follows that it can take in:
 * the music there is no longer heard in its key, or its chord there has none of the functions a progression is made of.
 */
function bestChain(
  shape: Shape,
  first: NumeralHypothesis,
  { next, isFollowed }: Following,
): Chain | undefined {
  let best: Chain | undefined;
  const visit = (chain: Chain) => {
    const last = chain.numerals.at(-1) as NumeralHypothesis;
    const isDone = isFinished(shape, chain);
    const following = isDone ? [] : next(last);
    for (const numeral of following) visit(continued(shape, chain, numeral));
    if (following.length > 0 || chain.functions.length < 2) return;
    const counted =
      !isDone && isFollowed(last) ? { ...chain, isBroken: true } : chain;
    if (best === undefined || isBetter(counted, best)) best = counted;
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
