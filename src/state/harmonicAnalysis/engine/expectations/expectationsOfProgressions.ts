/**
 * The expectations chords raise of the chords after them, beyond the dominant's (see `expectationsOfDominants.ts`).
 * A predominant chord normally goes on to the dominant; a cadential six-four and a tonicization wait, by definition, for the chord that settles them;
 * a sequence leads a listener to expect its pattern to go on; and a progression under way waits for the rest of its functions.
 */

import { liveNumeralsOfChord } from "#state/harmonicAnalysis/engine/collections/liveIndex.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import {
  expectationOfChord,
  type Hypotheses,
  liveOfKind,
  type Raiser,
  type Verdict,
} from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import {
  numeralsAfterReads,
  type RaiserBySource,
  raiserOf,
  raisingOf,
} from "#state/harmonicAnalysis/engine/expectations/expectationSources.ts";
import {
  awaitedChordRaisers,
  dominantOf,
} from "#state/harmonicAnalysis/engine/expectations/expectationsOfAwaitedChords.ts";
import { progressionUnderWayRaisers } from "#state/harmonicAnalysis/engine/expectations/expectationsOfProgressionsUnderWay.ts";
import { sequenceRaisers } from "#state/harmonicAnalysis/engine/expectations/expectationsOfSequences.ts";
import {
  type ChordHypothesis,
  isLive,
  type NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isTonicSixFour } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { predominantLeadsToDominant } from "#state/harmonicAnalysis/patterns/functionRules.ts";
import { type Key, keyId } from "#state/harmonicAnalysis/patterns/key.ts";

export const progressionRaisers: readonly RaiserBySource[] = [
  (_heard, hypotheses) =>
    raisingOf({
      sources: liveOfKind(hypotheses, "Numeral"),
      raise: (numeral) => predominantExpectationsOf(hypotheses, numeral),
      readsOf: (numeral) => predominantReads(hypotheses, numeral),
    }),
  ...awaitedChordRaisers,
  ...sequenceRaisers,
  ...progressionUnderWayRaisers,
];

export const progressionExpectations: Raiser = raiserOf(progressionRaisers);

/**
 * A subdominant chord expects a chord of dominant function in its key, or a tonic six-four, which both books hear as a dominant.
 * Another subdominant chord takes the expectation over.
 */
function predominantExpectationsOf(
  hypotheses: Hypotheses,
  numeral: NumeralHypothesis,
): readonly Expectation[] {
  const chord = hypotheses.get(numeral.chordId);
  if (numeral.harmonicFunction !== "Subdominant") return [];
  if (chord?.kind !== "Chord" || !isLive(chord)) return [];
  const rule = predominantLeadsToDominant;
  const expectation = expectationOfChord(hypotheses, numeral, chord, {
    ground: { kind: "Tendency", rule },
    groundId: rule.id,
    goals: [dominantOf(numeral.key)],
    verdictOn: (next) => verdictAfterPredominant(hypotheses, numeral.key, next),
  });
  return [{ ...expectation, label: `${numeral.numeral.text} to V` }];
}

/** What a subdominant chord's expectation reads: its chord, and the chords after it with their numerals. */
function predominantReads(
  hypotheses: Hypotheses,
  numeral: NumeralHypothesis,
): readonly string[] {
  const chord = hypotheses.get(numeral.chordId);
  if (numeral.harmonicFunction !== "Subdominant" || chord?.kind !== "Chord")
    return [numeral.chordId];
  return [numeral.chordId, ...numeralsAfterReads(hypotheses, chord)];
}

function verdictAfterPredominant(
  hypotheses: Hypotheses,
  key: Key,
  next: ChordHypothesis,
): Verdict {
  const numeral = liveNumeralsOfChord(hypotheses, next.id).find(
    (each) => keyId(each.key) === keyId(key) && each.start <= next.start,
  );
  if (numeral === undefined) return false;
  const { harmonicFunction } = numeral;
  if (
    harmonicFunction === "Dominant" ||
    isTonicSixFour(next.chord, numeral.numeral, numeral.bassMember)
  )
    return true;
  return harmonicFunction === "Subdominant" ? undefined : false;
}
