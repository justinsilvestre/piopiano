/**
 * How likely each live hypothesis is next to its rivals, from 0 to 1. The number is a measure for comparing hypotheses, not a probability.
 * A hypothesis of a ranked layer has 1 where its best path is the best path of the layer, and its likelihood halves each time its best path
 * falls a further set amount behind, an amount set for each layer. Any other hypothesis is as likely as what it rests on.
 * A cadence that a likely phrase or cadenced group ends with is also no likelier than the likeliest such unit. One that no likely phrase ends with
 * stays offered (see `cadenceStanding.ts`), as likely as a phrase as far behind as the nearest phrase ending with it was when the ranking set it aside,
 * or, where no such phrase is known, behind every cadence a phrase kept ends with.
 * A cadence on contrapuntal content (see `isContrapuntalCadence`) is no likelier than `CONTRAPUNTAL_CADENCE` wherever it falls,
 * and so is an evaded cadence whose V no pre-dominant or cadential six-four approaches (see `isCadentialApproach`),
 * and a half cadence whose V continues a dominant already sounding.
 * A cadence whose goal is the tonic triad heard before its seventh reads that triad as likely as the chord it is offered behind (see `isGoalTonicBeforeSeventh`).
 * What rests on a key is as likely as the key is where it lies: a key may be the likeliest for one stretch of its span and not for another,
 * as the home key is before a change of key and after it.
 */
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import { numeralsBefore } from "#state/harmonicAnalysis/engine/collections/placeLookup.ts";
import {
  chordsBeginningWith,
  groundGroupsOf,
  supportsAmong,
} from "#state/harmonicAnalysis/engine/dependence.ts";
import {
  type CadenceHypothesis,
  covers,
  type Hypothesis,
  isLive,
  isOfferedBehind,
  type NumeralHypothesis,
  restsOnChordBehind,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { unitsEndingFinder } from "#state/harmonicAnalysis/engine/layers/cadences/cadenceStanding.ts";
import { hasDominantArrivedBefore } from "#state/harmonicAnalysis/engine/layers/cadences/dominantArrival.ts";
import { isTonicBeforeItsSeventh } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindTriadBeforeSeventh.ts";
import {
  MARGINS,
  type RankedKind,
} from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import { dependentsOf } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  isCadentialApproach,
  isContrapuntalCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { cadentialSixFour } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { isDominantOfKey } from "#state/harmonicAnalysis/patterns/numeral.ts";

/**
 * How far behind the best path a hypothesis of each layer falls for its likelihood to halve, in the units of a shortfall.
 * These are constants for showing likelihoods, with no source. They were set to half of each layer's margin when they were chosen,
 * so that the screen's words for likelihood fell about where they did before; the margins may change without them.
 * Cadenced groups take the phrases' amount, which is a choice as well.
 */
export const HALVING_SHORTFALLS = {
  Bass: 1,
  Chord: 1,
  Key: 4,
  Phrase: 1,
  CadencedGroup: 1,
} as const;

/**
 * A chord offered behind another that the chord ranking does not hold, as one its leader has left behind, is half as likely as its leader,
 * as it is where the ranking holds it (see `chordsBehind.ts`).
 * A held harmony that gives way to the pre-dominant and dominant it spans is offered behind those chords in the same way (see `heldChordHypotheses.ts`).
 */
const BEHIND = 0.5;

/**
 * The likelihood of a cadence that no likely phrase ends with, nor one the ranking set aside: one halving below the least likely phrase kept,
 * so that it comes after every cadence a phrase kept ends with. The size is a choice, not from a source.
 */
const LONE_CADENCE = likelihoodBehind(
  MARGINS.Phrase + HALVING_SHORTFALLS.Phrase,
  "Phrase",
);

/**
 * The highest likelihood of a cadence on contrapuntal content: a half, which the screen calls less likely.
 * Kostka, Payne & Almén name such a cadence (pp. 147–148) and Caplin does not (*Cadence*, pp. 23–24, 142–143), so it stays offered
 * without being preferred. The size is a choice, not from a source.
 * An evaded cadence is an implied authentic cadence that fails to reach its final tonic (Caplin, glossary, p. 586), so it presupposes
 * a cadential progression under way. Where V comes with no pre-dominant or cadential six-four before it, V–I⁶ may as well prolong the tonic
 * (pp. 24, 142–143), and the evaded cadence has the same ceiling.
 * So has a half cadence whose dominant had already arrived (see `hasDominantArrivedBefore`): Caplin finds such an HC problematic
 * for want of a harmonic progression into it, though the stop in activity there leads some to name it (p. 47).
 */
const CONTRAPUNTAL_CADENCE = 0.5;

/**
 * The likelihood of each live hypothesis, by id, given how the ranked layers rank.
 * A hypothesis among those kept has the likelihood given there, and is as likely as that wherever a hypothesis rests on it.
 */
export function likelihoodsAmong(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rankings: Readonly<Partial<Record<RankedKind, Ranking>>>,
  keyShortfallAt?: (id: string, event: number) => number,
  kept: ReadonlyMap<string, number> = new Map(),
): ReadonlyMap<string, number> {
  const ranked = rankedLikelihoods(rankings);
  /** How likely a ground is where the hypothesis resting on it begins. */
  const likelihoodUnder =
    (hypothesis: Hypothesis) =>
    (ground: Hypothesis): number => {
      if (isGoalTonicBeforeSeventh(hypotheses, hypothesis, ground))
        return likelihoodAtArrival(ground);
      const global = likelihoodOf(ground);
      // A key kept as it was is as likely as that where it is heard, and where it is not heard, not at all, as for a key still weighed.
      if (kept.has(ground.id) && ground.kind === "Key")
        return covers(ground, hypothesis.start) ? global : 0;
      if (
        kept.has(ground.id) ||
        ground.kind !== "Key" ||
        keyShortfallAt === undefined ||
        global === 0
      )
        return global;
      return likelihoodBehind(
        keyShortfallAt(ground.id, hypothesis.start),
        "Key",
      );
    };
  const found = new Map<string, number>();
  const unitsEnding = unitsEndingFinder(hypotheses);
  const likelihoodAsGoal = (hypothesis: Hypothesis): number => {
    if (hypothesis.kind !== "Cadence") return 1;
    if (hypothesis.cadence === "Evaded")
      return isApproachedCadentially(hypotheses, hypothesis)
        ? 1
        : CONTRAPUNTAL_CADENCE;
    const ceiling =
      isContrapuntalCadence(
        hypothesis,
        goalBassMemberOf(hypotheses, hypothesis),
      ) ||
      (hypothesis.cadence === "Half" &&
        hasDominantArrivedBefore(hypotheses, hypothesis))
        ? CONTRAPUNTAL_CADENCE
        : 1;
    const ending = unitsEnding(hypothesis.id);
    if (ending.length > 0)
      return Math.min(ceiling, Math.max(0, ...ending.map(likelihoodOf)));
    const nearest = nearestShortfallSetAside(hypotheses, hypothesis.id);
    return Math.min(
      ceiling,
      nearest === undefined
        ? LONE_CADENCE
        : likelihoodBehind(nearest, "Phrase"),
    );
  };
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
    const ownRank = ranked.get(hypothesis.id);
    const likelihood =
      ownRank ??
      Math.min(
        likelihoodFromGrounds(
          hypothesis,
          supportsAmong(
            (id) => hypotheses.get(id),
            () => chordsBeginningWith(hypotheses, hypothesis),
            hypothesis,
          ),
          likelihoodUnder(hypothesis),
        ),
        likelihoodAsGoal(hypothesis),
      ) *
        (ownRank === undefined &&
        (isOfferedBehind(hypothesis) ||
          (hypothesis.kind === "HeldChord" && hypothesis.givesWay))
          ? BEHIND
          : 1);
    found.set(hypothesis.id, likelihood);
    return likelihood;
  };
  /** How likely a numeral on a chord offered behind another is with that chord read as likely as its leader. */
  const likelihoodAtArrival = (numeral: Hypothesis): number =>
    Math.min(
      1,
      ...numeral.restsOn.flatMap((id) => {
        const ground = hypotheses.get(id);
        if (ground === undefined) return [];
        const leader =
          ground.kind === "Chord" && ground.behind !== undefined
            ? hypotheses.get(ground.behind.leaderId)
            : undefined;
        return [likelihoodUnder(numeral)(leader ?? ground)];
      }),
    );
  for (const each of hypotheses.values()) likelihoodOf(each);
  return found;
}

/**
 * Whether the ground is a cadence's goal read as the tonic triad heard before its seventh (see `behindTriadBeforeSeventh.ts`).
 * The cadence arrives where its final harmony first appears (Caplin, *Cadence*, p. 31), when the triad is all that has been heard,
 * and a seventh that occupies only part of a chord's duration may be read either as the chord's or as a nonchord tone (Kostka, Payne & Almén, p. 219).
 * So at the goal the triad is as likely as the seventh chord it is offered behind.
 */
function isGoalTonicBeforeSeventh(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  hypothesis: Hypothesis,
  ground: Hypothesis,
): boolean {
  return (
    hypothesis.kind === "Cadence" &&
    ground.kind === "Numeral" &&
    hypothesis.restsOn.at(-1) === ground.id &&
    isTonicBeforeItsSeventh(hypotheses, ground)
  );
}

function rankedLikelihoods(
  rankings: Readonly<Partial<Record<RankedKind, Ranking>>>,
): ReadonlyMap<string, number> {
  const ranked = Object.entries(rankings) as [RankedKind, Ranking][];
  // A phrase the best path took in before the start of the hindsight but leaves after it is also an alternative, and is as likely as that.
  return new Map([
    ...ranked.flatMap(([, { best }]) => best.map(({ id }) => [id, 1] as const)),
    ...ranked.flatMap(([kind, { alternatives }]) =>
      alternatives.map(
        ({ id, shortfall }) => [id, likelihoodBehind(shortfall, kind)] as const,
      ),
    ),
  ]);
}

/**
 * The likelihood of a hypothesis of the given layer whose best path falls the given shortfall behind the best path of the layer.
 * It is given in hundredths, so that a likelihood changes only where the change can be seen.
 */
export function likelihoodBehind(shortfall: number, kind: RankedKind): number {
  const likelihood = Math.min(1, 2 ** (-shortfall / HALVING_SHORTFALLS[kind]));
  return Math.round(likelihood * 100) / 100;
}

/**
 * The likelihood a hypothesis takes from the hypotheses it rests on: of the groups of grounds it needs one of (see `groundGroupsOf`),
 * as likely as the likeliest of each group, and as the least likely of those. Where it needs none, it has 1.
 */
function likelihoodFromGrounds(
  hypothesis: Hypothesis,
  grounds: readonly Hypothesis[],
  likelihoodOf: (hypothesis: Hypothesis) => number,
): number {
  return Math.min(
    1,
    ...groundGroupsOf(hypothesis, grounds).map((group) =>
      Math.max(...group.map(likelihoodOf)),
    ),
  );
}

/** The least shortfall at which the ranking set aside a phrase ending with the cadence, if it set any aside. */
function nearestShortfallSetAside(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  cadenceId: string,
): number | undefined {
  const shortfalls = dependentsOf(hypotheses, cadenceId).flatMap((id) => {
    const each = hypotheses.get(id);
    return each?.kind === "Phrase" &&
      each.status === "Unlikely" &&
      each.cadenceIds.includes(cadenceId) &&
      each.shortfallSetAside !== undefined
      ? [each.shortfallSetAside]
      : [];
  });
  return shortfalls.length === 0 ? undefined : Math.min(...shortfalls);
}

/** The chord member in the bass of the numeral a cadence arrives at, the last one it rests on, or the root where that numeral is not known. */
function goalBassMemberOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  cadence: CadenceHypothesis,
): number {
  const goal = hypotheses.get(cadence.restsOn.at(-1) ?? "");
  return goal?.kind === "Numeral" ? goal.bassMember : 0;
}

/**
 * Whether a cadence's V is approached as in a cadential progression: by a pre-dominant or a cadential six-four just before the dominant harmony.
 * That harmony may take in several chords, since moving between V, V⁷ and vii° is not a change of function (Kostka, Payne & Almén, p. 102).
 * The approach is read from the chords the chord layer weighs: a chord offered behind another is a second hearing of the leader's notes
 * that the chord layer never prefers (see `chordsBehind.ts`), so neither it nor a cadential six-four heard only on it makes a cadential progression of what the chord layer hears.
 */
function isApproachedCadentially(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  cadence: CadenceHypothesis,
): boolean {
  return cadence.restsOn.slice(0, -1).some((id) => {
    const dominant = hypotheses.get(id);
    return (
      dominant?.kind === "Numeral" && isDominantApproached(hypotheses, dominant)
    );
  });
}

function isDominantApproached(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  dominant: NumeralHypothesis,
): boolean {
  if (isEmbellishedBySixFour(hypotheses, dominant.id)) return true;
  return numeralsBefore(hypotheses, dominant).some((each) => {
    const chord = hypotheses.get(each.chordId);
    return (
      chord?.kind === "Chord" &&
      !isOfferedBehind(chord) &&
      (isCadentialApproach(chord.chord, each.numeral, each.bassMember) ||
        (isDominantOfKey(each.numeral) &&
          isDominantApproached(hypotheses, each)))
    );
  });
}

function isEmbellishedBySixFour(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  dominantId: string,
): boolean {
  return dependentsOf(hypotheses, dominantId).some((id) => {
    const each = hypotheses.get(id);
    return (
      each?.kind === "EmbellishingChord" &&
      each.pattern === cadentialSixFour &&
      isLive(each) &&
      isSixFourWeighed(hypotheses, each)
    );
  });
}

/** Whether a reading the cadential six-four rests on from its start, of the six-four or of the dominant heard from it on, is of a chord not offered behind another. */
function isSixFourWeighed(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  sixFour: Hypothesis,
): boolean {
  return sixFour.restsOn.some((id) => {
    const ground = hypotheses.get(id);
    return (
      ground !== undefined &&
      ground.start === sixFour.start &&
      !restsOnChordBehind(hypotheses, ground)
    );
  });
}
