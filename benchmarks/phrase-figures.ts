/**
 * What the engine does with one expert's phrases in a piece: at each phrase, whether it names a phrase with the same bounds,
 * at the time (a measure after the goal arrives) and in hindsight (after the whole piece), and where its own phrases end where the expert's do not.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  falsePhrasesOf,
  type PhraseBounds,
  type PhraseLook,
  type PhraseStanding,
  phraseStandingOf,
} from "./phrase-standing.ts";
import type { MeasureSpan } from "./place-labels.ts";
import { placeOf } from "./time-place.ts";

export type PhraseResult = Readonly<{
  where: string;
  atTheTime: PhraseStanding;
  hindsight: PhraseStanding;
}>;

/** The expert whose phrases are read, each of them and its standing, the music's length in minutes, and where phrases no expert ends end. */
export type PhraseFigures = Readonly<{
  expert: string | undefined;
  minutes: number;
  references: readonly PhraseResult[];
  falseInHindsight: readonly string[];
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
  const standingIn = (reading: Reading | undefined, bounds: PhraseBounds) =>
    reading === undefined
      ? "NeverNamed"
      : phraseStandingOf(bounds, reading, look);
  const where = (onset: number) =>
    placeOf(onset, score.spans, look.beatAt(onset));
  return {
    expert: reference.expert,
    minutes: passage.minutes,
    references: reference.phrases.map((bounds) => ({
      where: `${bounds.start === undefined ? "?" : where(bounds.start)} to ${where(bounds.end)}`,
      atTheTime: standingIn(
        snapshots[eventAMeasureAfter(bounds.end, passage.onsets, score)],
        bounds,
      ),
      hindsight: standingIn(last, bounds),
    })),
    falseInHindsight:
      last === undefined || reference.expert === undefined
        ? []
        : falsePhrasesOf(reference.phrases, last, look).map(where),
  };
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
