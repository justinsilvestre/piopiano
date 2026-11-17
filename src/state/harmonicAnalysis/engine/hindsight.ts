/**
 * How far back the engine weighs the music again. A hypothesis whose span ended before the start of the engine's hindsight is settled:
 * it keeps the likelihood it had, is no longer weighed again, and the builders of derived layers no longer work from it.
 * A hypothesis still open, such as the home key or a phrase under way, stays revisable however long ago it began.
 */
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/observations/observations.ts";

/**
 * How many measures back from the latest event the engine's hindsight reaches.
 * Measured on twelve whole pieces (Mozart, Beethoven, Chopin, Bach) with hindsight unlimited, no preferred reading of key or chord
 * changed more than 16 measures after the music it reads, apart from one note's resolution heard 21 measures later,
 * and 0.2% of events changed what is offered that far back. With 8 measures the preferred key of 0.7% of the music would have differed.
 */
export const MEASURES_OF_HINDSIGHT = 16;

/** The first event within the hindsight of the latest event heard: the earliest that lies less than the horizon's length before it, in measures. */
export function hindsightStart(heard: Heard): number {
  const positions = positionsUpTo(heard);
  const reach = (positions[heard.eventIndex] ?? 0) - MEASURES_OF_HINDSIGHT;
  let low = 0;
  let high = heard.eventIndex;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((positions[middle] ?? 0) < reach) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Whether the hypothesis's span ended before the start of the hindsight, so that it is settled. */
export function isBeyondHindsight(
  hypothesis: Hypothesis,
  start: number,
): boolean {
  return hypothesis.end !== undefined && hypothesis.end <= start;
}

/**
 * Whether the hypothesis with the given id, as the engine held it, is settled: it ended before the start of the hindsight,
 * and so did everything it rests on. A reading that rests on one still revisable, such as a Roman numeral in a key still open, follows it.
 */
export function settledFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  start: number,
): (id: string) => boolean {
  const known = new Map<string, boolean>();
  const isSettled = (id: string): boolean => {
    const found = known.get(id);
    if (found !== undefined) return found;
    const hypothesis = hypotheses.get(id);
    // A hypothesis counts as unsettled while what it rests on is worked out, so that hypotheses resting on each other end the search.
    known.set(id, false);
    const settled =
      hypothesis !== undefined &&
      isBeyondHindsight(hypothesis, start) &&
      hypothesis.restsOn.every(
        (ground) => !hypotheses.has(ground) || isSettled(ground),
      );
    known.set(id, settled);
    return settled;
  };
  return isSettled;
}

/** The likelihoods after the latest event, with each live hypothesis settled by then keeping the likelihood it had before it. */
export function likelihoodsWithSettledKept(
  after: ReadonlyMap<string, number>,
  before: ReadonlyMap<string, number>,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isSettled: (id: string) => boolean,
): ReadonlyMap<string, number> {
  const kept = new Map(after);
  for (const [id, likelihood] of before) {
    const hypothesis = hypotheses.get(id);
    if (hypothesis !== undefined && isLive(hypothesis) && isSettled(id))
      kept.set(id, likelihood);
  }
  return kept;
}

type Positions = { measuresBefore: number[]; positions: number[] };

const positionsByPassage = new WeakMap<Observations, Positions>();

/**
 * Where each event heard so far lies, in measures from the start: how many measures began before its own, and how far into its measure it falls.
 * The positions are kept for the passage and extended as events are heard; each depends only on the events up to its own.
 */
function positionsUpTo(heard: Heard): readonly number[] {
  const kept = positionsByPassage.get(heard.observations) ?? {
    measuresBefore: [],
    positions: [],
  };
  positionsByPassage.set(heard.observations, kept);
  const { measuresBefore, positions } = kept;
  for (let index = positions.length; index <= heard.eventIndex; index++) {
    const event = heard.events[index];
    const before = heard.events[index - 1];
    if (event === undefined) break;
    const isNewMeasure =
      before !== undefined && event.measureStart !== before.measureStart;
    const count = (measuresBefore[index - 1] ?? 0) + (isNewMeasure ? 1 : 0);
    measuresBefore.push(count);
    positions.push(
      count + (event.onset - event.measureStart) / event.measureLength,
    );
  }
  return positions;
}
