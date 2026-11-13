/**
 * Offers a melody that a piece plays more than once only the first time at each level,
 * whether it comes back over another accompaniment or with another cadence.
 */

import { map2 } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Candidate } from "#state/sightReading/analysis.ts";
import { variantFor } from "#state/sightReading/analysis.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import type { HandFit } from "#state/sightReading/level.ts";
import { melodyHand } from "#state/sightReading/melody.ts";

/**
 * An excerpt of the piece and the ways it is fitted to levels.
 */
export type Excerpt<A = unknown, Fit = unknown> = Readonly<
  A & {
    firstMeasure: number;
    lastMeasure: number;
    fits: readonly Fitted<Fit>[];
  }
>;

type Fitted<Fit> = Fit & { level: number; adaptations: readonly Adaptation[] };

type Melody = readonly [number, readonly number[]];

/**
 * The excerpts, given with the piece's candidates, without the fits whose melody an earlier excerpt offers at the same level,
 * and without excerpts left with no fits.
 */
export function onceEachMelody<A, Fit>(
  candidates: readonly Candidate[],
  excerpts: readonly Excerpt<A, Fit>[],
): Excerpt<A, Fit>[] {
  const byMeasures = new Map(
    candidates.map((candidate) => [
      `${candidate.segment.firstMeasure},${candidate.segment.lastMeasure}`,
      candidate,
    ]),
  );

  const melodyOf = (
    excerpt: Excerpt<A, Fit>,
    fit: Fitted<Fit>,
  ): Melody | undefined => {
    const candidate = byMeasures.get(
      `${excerpt.firstMeasure},${excerpt.lastMeasure}`,
    );
    return candidate === undefined
      ? undefined
      : [fit.level, melodyPrints(candidate, fit.adaptations)];
  };

  const isOffered = (offered: readonly Melody[], [level, prints]: Melody) =>
    offered.some(
      ([offeredLevel, offeredPrints]) =>
        offeredLevel === level && isSameMelody(offeredPrints, prints),
    );

  const offered: Melody[] = [];
  const kept: Excerpt<A, Fit>[] = [];
  for (const excerpt of excerpts) {
    const fits = excerpt.fits.filter((fit) => {
      const melody = melodyOf(excerpt, fit);
      return melody === undefined ? true : !isOffered(offered, melody);
    });
    for (const fit of fits) {
      const melody = melodyOf(excerpt, fit);
      if (melody !== undefined) offered.push(melody);
    }
    if (fits.length > 0) kept.push({ ...excerpt, fits });
  }
  return kept;
}

/**
 * Whether two melodies, given by the numbers that identify their measures, are the same in all measures but at most one in four or more.
 */
function isSameMelody(
  first: readonly number[],
  second: readonly number[],
): boolean {
  return (
    first.length === second.length &&
    map2((a, b) => a !== b, first, second).filter((differs) => differs)
      .length <= mostDifferingMeasures(first.length)
  );
}

function mostDifferingMeasures(measures: number): number {
  return measures >= 4 ? 1 : 0;
}

/**
 * Identifies each measure of the melody of a candidate as fitted with the given adaptations: the music of the hand read alone, or of the hand carrying the melody.
 */
function melodyPrints(
  candidate: Candidate,
  adaptations: readonly Adaptation[],
): readonly number[] {
  return (
    melodyHandOf(candidate, adaptations)?.measurePrints ?? [
      candidate.fingerprint,
    ]
  );
}

function melodyHandOf(
  candidate: Candidate,
  adaptations: readonly Adaptation[],
): HandFit | undefined {
  const [rightHand, leftHand] = handsAfter(candidate, adaptations);
  const keptHand = firstKeptHand(adaptations);
  if (keptHand === "RightHand") return rightHand;
  if (keptHand === "LeftHand") return leftHand;
  if (rightHand !== undefined && leftHand !== undefined)
    return melodyHand(rightHand, leftHand) === "LeftHand"
      ? leftHand
      : rightHand;
  if (rightHand === undefined) return leftHand;
  return rightHand;
}

/**
 * The hands' measurements once the adaptations that change the notes or rhythm are made.
 */
function handsAfter(
  candidate: Candidate,
  adaptations: readonly Adaptation[],
): readonly [HandFit | undefined, HandFit | undefined] {
  const variant = variantFor(adaptations, candidate);
  return variant === undefined
    ? [candidate.rightHand, candidate.leftHand]
    : [variant.rightHand, variant.leftHand];
}

function firstKeptHand(adaptations: readonly Adaptation[]): Hand | undefined {
  for (const adaptation of adaptations)
    if (adaptation.kind === "OneHand") return adaptation.value;
  return undefined;
}
