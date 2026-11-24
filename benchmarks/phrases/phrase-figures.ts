/**
 * What the engine does with one expert's phrases in a piece: at each phrase, whether it names a phrase with the same bounds,
 * at the time (a measure after the goal arrives) and in hindsight (after the whole piece), and where its own phrases end where the expert's do not.
 * Each level of the engine's grouping is read on its own, and the phrases the expert begins on the goal of the one before are read at every level.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { MeasureSpan } from "../references/place-labels.ts";
import { placeOf } from "../references/time-place.ts";
import type { TripleCounts } from "./l-measure.ts";
import { bestLevelOf } from "./phrase-best-level.ts";
import { phraseTripleCountsOf } from "./phrase-hierarchy.ts";
import {
  CADENCE_LEVEL,
  PHRASE_LEVELS,
  type PhraseLevel,
} from "./phrase-levels.ts";
import { type Overlap, overlapOf } from "./phrase-overlaps.ts";
import {
  falsePhrasesOf,
  isGoalNamed,
  liveGoalsOf,
  type PhraseBounds,
  type PhraseLook,
  type PhraseStanding,
  phraseStandingOf,
} from "./phrase-standing.ts";

/** One of the expert's phrases: where it lies, whether the expert gives a cadence at its end (where the expert labels cadences), and what the engine names there. */
export type PhraseResult = Readonly<{
  where: string;
  cadence: boolean | undefined;
  atTheTime: PhraseStanding;
  hindsight: PhraseStanding;
  /** Whether a live phrase has its goal within a beat of the expert's, wherever it begins. */
  goalAtTheTime: boolean;
  goalInHindsight: boolean;
  /** Where the expert begins the phrase on the goal of the one before, what the engine begins there at any level. */
  overlap?: Overlap;
}>;

/** The expert's phrases against one level of the engine's grouping, where the level's phrases end where the expert's do not, and how many goals it has, in hindsight. */
export type LevelFigures = Readonly<{
  level: PhraseLevel;
  references: readonly PhraseResult[];
  falseInHindsight: readonly string[];
  goalsInHindsight: number;
}>;

/**
 * The expert whose phrases are read, the music's length in minutes, each of the expert's phrases and its standing against the phrases cadences end,
 * where those phrases end where the expert's do not, the same against each level, the level that matches the expert's phrases best,
 * and the triples of the L-measure in hindsight.
 */
export type PhraseFigures = Readonly<{
  expert: string | undefined;
  minutes: number;
  references: readonly PhraseResult[];
  falseInHindsight: readonly string[];
  levels: readonly LevelFigures[];
  bestLevel: PhraseLevel;
  triples: TripleCounts | undefined;
}>;

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods">;

type Score = Readonly<{
  spans: ReadonlyMap<number, MeasureSpan>;
  beatLengthAt: (measure: number) => number;
}>;

export function phraseFiguresOf(
  reference: Readonly<{
    expert: string | undefined;
    phrases: readonly PhraseBounds[];
  }>,
  snapshots: readonly Reading[],
  passage: Readonly<{ onsets: readonly number[]; minutes: number }>,
  score: Score,
): PhraseFigures {
  const look: PhraseLook = {
    onsets: passage.onsets,
    beatAt: (onset) => score.beatLengthAt(measureAt(onset, score.spans)),
  };
  const last = snapshots.at(-1);
  const where = (onset: number) =>
    placeOf(onset, score.spans, look.beatAt(onset));
  const atLevel = (level: PhraseLevel): LevelFigures => {
    const references = reference.phrases.map((bounds) => {
      const then =
        snapshots[eventAMeasureAfter(bounds.end, passage.onsets, score)];
      const standingIn = (reading: Reading | undefined) =>
        reading === undefined
          ? "NeverNamed"
          : phraseStandingOf(bounds, reading, look, level);
      const goalIn = (reading: Reading | undefined) =>
        reading !== undefined && isGoalNamed(bounds, reading, look, level);
      return {
        where: `${bounds.start === undefined ? "?" : where(bounds.start)} to ${where(bounds.end)}`,
        cadence: bounds.cadence,
        atTheTime: standingIn(then),
        hindsight: standingIn(last),
        goalAtTheTime: goalIn(then),
        goalInHindsight: goalIn(last),
      } satisfies PhraseResult;
    });
    const isRead = last !== undefined && reference.expert !== undefined;
    return {
      level,
      references,
      falseInHindsight: isRead
        ? falsePhrasesOf(reference.phrases, last, look, level).map(where)
        : [],
      goalsInHindsight: isRead ? liveGoalsOf(last, look, level).length : 0,
    };
  };
  const levels = PHRASE_LEVELS.map(atLevel);
  const cadenceLevel = levels.find((each) => each.level === CADENCE_LEVEL);
  return {
    expert: reference.expert,
    minutes: passage.minutes,
    references: (cadenceLevel?.references ?? []).map((result, index) => {
      const overlap = overlapAt(index, reference.phrases, {
        snapshots,
        passage,
        score,
      });
      return overlap === undefined ? result : { ...result, overlap };
    }),
    falseInHindsight: cadenceLevel?.falseInHindsight ?? [],
    levels,
    bestLevel: bestLevelOf(levels),
    triples:
      last === undefined || reference.phrases.length === 0
        ? undefined
        : phraseTripleCountsOf(
            reference.phrases,
            last,
            passage.onsets,
            score.spans,
          ),
  };
}

/** What the engine begins where the expert's phrase begins on the goal of the one before, or undefined where it does not. */
function overlapAt(
  index: number,
  phrases: readonly PhraseBounds[],
  {
    snapshots,
    passage,
    score,
  }: Readonly<{
    snapshots: readonly Reading[];
    passage: Readonly<{ onsets: readonly number[] }>;
    score: Score;
  }>,
): Overlap | undefined {
  const bounds = phrases[index];
  const before = phrases[index - 1];
  if (!bounds?.elided || bounds.start === undefined || before === undefined)
    return undefined;
  return overlapOf(
    { start: bounds.start, goalBefore: before.end },
    {
      soon: snapshots[eventAMeasureAfter(bounds.start, passage.onsets, score)],
      last: snapshots.at(-1),
    },
    {
      onsets: passage.onsets,
      beatAt: (onset) => score.beatLengthAt(measureAt(onset, score.spans)),
    },
  );
}

/** The last event before a measure, the goal's own, has passed since the goal arrived. */
function eventAMeasureAfter(
  onset: number,
  onsets: readonly number[],
  score: Score,
): number {
  const until =
    onset + (score.spans.get(measureAt(onset, score.spans))?.length ?? 0);
  return Math.max(0, onsets.filter((each) => each < until - 1e-6).length - 1);
}

/** The number of the measure that holds the time, or the first measure's. */
function measureAt(
  onset: number,
  spans: ReadonlyMap<number, MeasureSpan>,
): number {
  const found = [...spans].find(
    ([, span]) =>
      span.start <= onset + 1e-6 && onset < span.start + span.length - 1e-6,
  );
  return found?.[0] ?? [...spans.keys()][0] ?? 0;
}
