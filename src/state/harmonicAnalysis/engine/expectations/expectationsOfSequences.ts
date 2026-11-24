/**
 * The expectations a sequence raises. Once a sequence has started, a listener expects its pattern of root motion to go on (see `patterns/functionRules.ts`),
 * so each chord heard as part of it, from the one that completes its first repetition, expects the chord after it to move as the pattern does.
 */

import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import {
  expectationOfChord,
  type Hypotheses,
  liveOfKind,
  type Raiser,
} from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import {
  chordsAfterReads,
  type RaiserBySource,
  raiserOf,
  raisingOf,
} from "#state/harmonicAnalysis/engine/expectations/expectationSources.ts";
import type {
  ChordHypothesis,
  SequenceHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { firstMemberInBass } from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";
import { sequenceOverridesFunction } from "#state/harmonicAnalysis/patterns/functionRules.ts";
import {
  FEWEST_CHORDS,
  rootStep,
  sequenceTypes,
} from "#state/harmonicAnalysis/patterns/sequence.ts";

type Entry = (typeof sequenceTypes)[number];

export const sequenceRaisers: readonly RaiserBySource[] = [
  (_heard, hypotheses) =>
    raisingOf({
      sources: liveOfKind(hypotheses, "Sequence"),
      raise: (sequence) => expectationsOfSequence(hypotheses, sequence),
      readsOf: (sequence) => [
        ...sequence.restsOn,
        ...runOf(hypotheses, sequence).flatMap(chordsAfterReads),
      ],
    }),
];

export const sequenceExpectations: Raiser = raiserOf(sequenceRaisers);

/** What each chord of the sequence, from the one that completes its first repetition, expects of the chord after it. */
function expectationsOfSequence(
  hypotheses: Hypotheses,
  sequence: SequenceHypothesis,
): readonly Expectation[] {
  const entry = sequenceTypes.find((each) => each.id === sequence.sequenceId);
  if (entry === undefined) return [];
  const run = sequence.restsOn.flatMap((id) => {
    const chord = hypotheses.get(id);
    return chord?.kind === "Chord" ? [chord] : [];
  });
  return run.flatMap((chord, index) => {
    // The pattern repeats, so the step expected after a chord is the step taken one cycle earlier.
    const earlier = run[index - entry.rootSteps.length];
    const following = run[index - entry.rootSteps.length + 1];
    if (index < FEWEST_CHORDS - 1 || !earlier || !following) return [];
    const step = rootStep(earlier.chord, following.chord);
    return [
      expectationAfter(hypotheses, sequence, chord, (next) =>
        continues(entry, chord, next, step),
      ),
    ];
  });
}

/** The chords the sequence is heard over. */
function runOf(
  hypotheses: Hypotheses,
  sequence: SequenceHypothesis,
): readonly ChordHypothesis[] {
  return sequence.restsOn.flatMap((id) => {
    const chord = hypotheses.get(id);
    return chord?.kind === "Chord" ? [chord] : [];
  });
}

function expectationAfter(
  hypotheses: Hypotheses,
  sequence: SequenceHypothesis,
  chord: ChordHypothesis,
  isContinuedBy: (next: ChordHypothesis) => boolean,
): Expectation {
  const rule = sequenceOverridesFunction;
  const expectation = expectationOfChord(hypotheses, sequence, chord, {
    ground: { kind: "Tendency", rule },
    groundId: rule.id,
    goals: [],
    verdictOn: isContinuedBy,
  });
  return {
    ...expectation,
    id: `${rule.id}:${sequence.id}:${chord.id}`,
    from: chord.start,
    label: "the sequence going on",
  };
}

/** Whether the next chord moves on from the chord by the expected step, as a chord the sequence's type admits. */
function continues(
  entry: Entry,
  chord: ChordHypothesis,
  next: ChordHypothesis,
  step: number,
): boolean {
  return (
    (entry.admits?.(next.chord, firstMemberInBass(next)) ?? true) &&
    chordId(next.chord) !== chordId(chord.chord) &&
    rootStep(chord.chord, next.chord) === step
  );
}
