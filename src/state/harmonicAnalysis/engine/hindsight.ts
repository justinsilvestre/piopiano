/**
 * How far back the engine weighs the music again. A hypothesis whose span ended before the start of the engine's hindsight is settled:
 * it keeps the likelihood it had, is no longer weighed again, and the builders of derived layers no longer work from it.
 * A hypothesis still open, such as the home key or a phrase under way, stays revisable however long ago it began.
 */
import {
  type CadenceHypothesis,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { RankedKind } from "#state/harmonicAnalysis/engine/ranking.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  phrase,
  phraseBegun,
} from "#state/harmonicAnalysis/patterns/cadence.ts";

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
 * Where the hypothesis's span ends, as far as settling goes. A hypothesis set aside stays as it was last weighed,
 * with no end if it was set aside while the music it reads was sounding, but some such hypotheses still end with that music:
 * - an unlikely Roman numeral is a reading of its chord, so it ends where the chord does;
 * - a cadence, unlikely or closed, ends where its goal chord does;
 * - a phrase heard to its cadences, unlikely or closed, ends where the last of their goal chords does;
 * - a phrase under way, unlikely or closed, is weighed only where it begins, so it ends right after that.
 */
export function settlingEndOf(
  hypothesis: Hypothesis,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): number | undefined {
  if (hypothesis.end !== undefined || isLive(hypothesis)) return hypothesis.end;
  if (hypothesis.kind === "Numeral")
    return hypothesis.status === "Unlikely"
      ? hypotheses.get(hypothesis.chordId)?.end
      : undefined;
  if (hypothesis.kind === "Cadence")
    return goalChordEndOf(hypothesis, hypotheses);
  if (hypothesis.kind !== "Phrase") return undefined;
  if (hypothesis.pattern === phraseBegun) return hypothesis.start + 1;
  if (hypothesis.pattern !== phrase) return undefined;
  const ends = hypothesis.cadenceIds.map((id) => {
    const cadence = hypotheses.get(id);
    return cadence?.kind === "Cadence"
      ? goalChordEndOf(cadence, hypotheses)
      : undefined;
  });
  return ends.length === 0 || ends.includes(undefined)
    ? undefined
    : Math.max(...(ends as number[]));
}

/** Where the cadence's goal chord ends, once it has: the chord its last numeral, the goal, reads. */
function goalChordEndOf(
  cadence: CadenceHypothesis,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): number | undefined {
  if (cadence.goalEnd !== undefined) return cadence.goalEnd;
  const goal = hypotheses.get(cadence.restsOn.at(-1) ?? "");
  if (goal?.kind !== "Numeral") return undefined;
  return goal.end ?? hypotheses.get(goal.chordId)?.end;
}

/** Whether the hypothesis's span, as far as settling goes, ended before the start of the hindsight. */
export function isSettledSpan(
  hypothesis: Hypothesis,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  start: number,
): boolean {
  const end = settlingEndOf(hypothesis, hypotheses);
  return end !== undefined && end <= start;
}

/**
 * Whether the hypothesis with the given id, as the engine held it, is settled: it ended before the start of the hindsight,
 * and so did everything it rests on, apart from keys. How a key stands at a place before the start of the hindsight is final (see `settledKeyPlaces.ts`),
 * so a reading built on a key over music before it, such as a Roman numeral, settles there although the key is still open.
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
      isSettledSpan(hypothesis, hypotheses, start) &&
      hypothesis.restsOn.every((ground) => {
        const each = hypotheses.get(ground);
        return each === undefined || each.kind === "Key" || isSettled(ground);
      });
    known.set(id, settled);
    return settled;
  };
  return isSettled;
}

/**
 * Whether a ranked layer is weighed over the whole passage rather than from the start of the hindsight.
 * A phrase is found only once its cadence is heard, often long after it began, and how it ranks changes with the phrases found after it.
 * Keys are weighed from the start of the hindsight, with how they stood before it kept (see `settledKeyPlaces.ts`).
 */
export function isWeighedWhole(kind: RankedKind): boolean {
  return kind === "Phrase";
}

/**
 * Whether the likelihood of the hypothesis with the given id is no longer worked out, since it ended before the start of the hindsight
 * and the paths of its layer are weighed only from that start. Keys and phrases are weighed over the whole passage, and a cadence is as likely
 * as the phrases it ends, so their likelihoods are always worked out.
 */
export function endedBeforeFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  start: number,
): (id: string) => boolean {
  return (id) => {
    const hypothesis = hypotheses.get(id);
    return (
      hypothesis !== undefined &&
      hypothesis.kind !== "Key" &&
      hypothesis.kind !== "Phrase" &&
      hypothesis.kind !== "Cadence" &&
      isBeyondHindsight(hypothesis, start)
    );
  };
}

/** The likelihoods each live hypothesis settled by now had before the latest event, which it keeps. */
export function likelihoodsKept(
  before: ReadonlyMap<string, number>,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isSettled: (id: string) => boolean,
): ReadonlyMap<string, number> {
  const kept = new Map<string, number>();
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
