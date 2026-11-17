/**
 * How likely each live hypothesis is next to its rivals, from 0 to 1. The number is a measure for comparing hypotheses, not a probability.
 * A hypothesis of a ranked layer has 1 where its best path is the best path of the layer, and less the further its best path falls behind,
 * down to 0 at the layer's margin. Any other hypothesis is as likely as what it rests on.
 * A cadence, being the end of a phrase, is also no likelier than the likeliest phrase that ends with it.
 * What rests on a key is as likely as the key is where it lies: a key may be the likeliest for one stretch of its span and not for another,
 * as the home key is before a change of key and after it.
 */
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import { phrasesEndingFinder } from "#state/harmonicAnalysis/engine/cadenceStanding.ts";
import {
  type Dependence,
  dependenceOf,
  supportsAmong,
} from "#state/harmonicAnalysis/engine/dependence.ts";
import {
  covers,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";

/**
 * The likelihood of each live hypothesis, by id, given how the ranked layers rank.
 * A hypothesis among those kept has the likelihood given there, and is as likely as that wherever a hypothesis rests on it.
 */
export function likelihoodsAmong(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rankings: readonly Ranking[],
  keyShortfallAt?: (id: string, event: number) => number,
  kept: ReadonlyMap<string, number> = new Map(),
): ReadonlyMap<string, number> {
  const ranked = rankedLikelihoods(rankings);
  const keyMargin = rankings.find((each) =>
    [...each.best, ...each.alternatives].some(
      ({ id }) => hypotheses.get(id)?.kind === "Key",
    ),
  )?.margin;
  /** How likely a ground is where the hypothesis resting on it begins. */
  const likelihoodUnder =
    (hypothesis: Hypothesis) =>
    (ground: Hypothesis): number => {
      const global = likelihoodOf(ground);
      // A key kept as it was is as likely as that where it is heard, and where it is not heard, not at all, as for a key still weighed.
      if (kept.has(ground.id) && ground.kind === "Key")
        return covers(ground, hypothesis.start) ? global : 0;
      if (
        kept.has(ground.id) ||
        ground.kind !== "Key" ||
        keyShortfallAt === undefined ||
        keyMargin === undefined ||
        global === 0
      )
        return global;
      return likelihoodBehind(
        keyShortfallAt(ground.id, hypothesis.start),
        keyMargin,
      );
    };
  const chords = [...hypotheses.values()].filter(
    (each) => each.kind === "Chord",
  );
  const found = new Map<string, number>();
  const phrasesEnding = phrasesEndingFinder(hypotheses);
  const likelihoodAsGoal = (hypothesis: Hypothesis): number =>
    hypothesis.kind === "Cadence" && hypothesis.cadence !== "Evaded"
      ? Math.max(0, ...phrasesEnding(hypothesis.id).map(likelihoodOf))
      : 1;
  const likelihoodOf = (hypothesis: Hypothesis): number => {
    if (!isLive(hypothesis)) return 0;
    const fixed = kept.get(hypothesis.id);
    if (fixed !== undefined) {
      found.set(hypothesis.id, fixed);
      return fixed;
    }
    const known = found.get(hypothesis.id);
    if (known !== undefined) return known;
    // A hypothesis counts as likely while what it rests on is followed, so that hypotheses resting on each other cannot be followed for ever.
    found.set(hypothesis.id, 1);
    const likelihood =
      ranked.get(hypothesis.id) ??
      Math.min(
        likelihoodFromGrounds(
          dependenceOf(hypothesis),
          supportsAmong(
            (id) => hypotheses.get(id),
            () => chords,
            hypothesis,
          ),
          likelihoodUnder(hypothesis),
        ),
        likelihoodAsGoal(hypothesis),
      );
    found.set(hypothesis.id, likelihood);
    return likelihood;
  };
  for (const each of hypotheses.values()) likelihoodOf(each);
  return found;
}

function rankedLikelihoods(
  rankings: readonly Ranking[],
): ReadonlyMap<string, number> {
  return new Map([
    ...rankings.flatMap(({ alternatives, margin }) =>
      alternatives.map(
        ({ id, shortfall }) =>
          [id, likelihoodBehind(shortfall, margin)] as const,
      ),
    ),
    ...rankings.flatMap(({ best }) => best.map(({ id }) => [id, 1] as const)),
  ]);
}

/**
 * The likelihood of a hypothesis whose best path falls the given shortfall behind the best path of a layer with the given margin.
 * It is given in hundredths, so that a likelihood changes only where the change can be seen.
 */
export function likelihoodBehind(shortfall: number, margin: number): number {
  const likelihood = Math.min(1, Math.max(0, 1 - shortfall / margin));
  return Math.round(likelihood * 100) / 100;
}

/**
 * The likelihood a hypothesis takes from the hypotheses it rests on. Where it needs them all, it is as likely as the least likely of them.
 * Where it needs any one of each kind, it is as likely as the likeliest of each kind, and as the least likely of those. Where they only suggested it, it has 1.
 */
function likelihoodFromGrounds(
  dependence: Dependence,
  grounds: readonly Hypothesis[],
  likelihoodOf: (hypothesis: Hypothesis) => number,
): number {
  if (dependence === "Suggested" || grounds.length === 0) return 1;
  if (dependence === "All") return Math.min(...grounds.map(likelihoodOf));
  const kinds = [...new Set(grounds.map((each) => each.kind))];
  return Math.min(
    ...kinds.map((kind) =>
      Math.max(
        ...grounds.filter((each) => each.kind === kind).map(likelihoodOf),
      ),
    ),
  );
}
