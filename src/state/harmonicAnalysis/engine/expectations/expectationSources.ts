/**
 * Expectations raised one hypothesis at a time, so that those of a hypothesis can be carried from one event to the next
 * while nothing they were worked out from has changed (see `expectationBook.ts`).
 * Each way of raising them names, for each hypothesis that raises some, what else its expectations read:
 * other hypotheses by id, and places where hypotheses are looked up, such as the chords that begin at an event.
 */
import type { Reaches } from "#state/harmonicAnalysis/engine/expectations/answerReach.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import {
  chordsAfter,
  type Hypotheses,
  type Raiser,
} from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import type {
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";

/** One way of raising expectations as it stands at an event: the hypotheses that raise them, and what each raises and reads. */
export type Raising = Readonly<{
  sources: readonly Hypothesis[];
  /** The expectations the hypothesis raises, with the answers heard so far. */
  raise(source: Hypothesis): readonly Expectation[];
  /**
   * The ids of the other hypotheses and the places its expectations are worked out from,
   * or `undefined` where they are worked out again at every event.
   */
  readsOf(source: Hypothesis): readonly string[] | undefined;
  /** Whether the expectations read the notes struck within the hypothesis's span, so that they can change until it has all been heard. */
  readsSpan: boolean;
}>;

export type RaiserBySource = (
  heard: Heard,
  hypotheses: Hypotheses,
  reaches: Reaches,
) => Raising;

/** A way of raising expectations whose hypotheses read nothing beyond themselves and the notes, unless it says otherwise. */
export function raisingOf<Source extends Hypothesis>(
  raising: Readonly<{
    sources: readonly Source[];
    raise(source: Source): readonly Expectation[];
    readsOf?(source: Source): readonly string[] | undefined;
    readsSpan?: boolean;
  }>,
): Raising {
  return { readsOf: () => [], readsSpan: false, ...raising };
}

/** Raises every expectation of the ways of raising them, in order. */
export function raiserOf(raisers: readonly RaiserBySource[]): Raiser {
  return (heard, hypotheses, reaches) =>
    raisers.flatMap((raiser) => {
      const raising = raiser(heard, hypotheses, reaches);
      return raising.sources.flatMap((source) => raising.raise(source));
    });
}

/** The place where the live chords that begin at the event are looked up. */
export function chordsStartingAt(event: number): string {
  return `@chords-from:${event}`;
}

/** The place where the live numerals of the chord with the given id are looked up. */
export function numeralsOfChord(chordId: string): string {
  return `@numerals-of:${chordId}`;
}

/** The place where the live phrases that begin at the event are looked up. */
export function phrasesStartingAt(event: number): string {
  return `@phrases-from:${event}`;
}

/** The place where what follows the chord is looked up, if it has ended. */
export function chordsAfterReads(chord: Hypothesis | undefined): string[] {
  return chord?.kind === "Chord" && chord.end !== undefined
    ? [chordsStartingAt(chord.end)]
    : [];
}

/** The places looked up where the chords that follow the chord are read with their numerals. */
export function numeralsAfterReads(
  hypotheses: Hypotheses,
  chord: ChordHypothesis,
): string[] {
  return [
    ...chordsAfterReads(chord),
    ...chordsAfter(hypotheses, chord).map((next) => numeralsOfChord(next.id)),
  ];
}

/** The id of the hypothesis and the places where looking it up finds it. */
export function readsTouchedBy(hypothesis: Hypothesis): readonly string[] {
  if (hypothesis.kind === "Chord")
    return [hypothesis.id, chordsStartingAt(hypothesis.start)];
  if (hypothesis.kind === "Numeral")
    return [hypothesis.id, numeralsOfChord(hypothesis.chordId)];
  if (hypothesis.kind === "Phrase")
    return [hypothesis.id, phrasesStartingAt(hypothesis.start)];
  return [hypothesis.id];
}
