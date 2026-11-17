/**
 * The expectations chords raise of the chords after them, beyond the dominant's (see `expectationsOfDominants.ts`).
 * A predominant chord normally goes on to the dominant; a cadential six-four and a tonicization wait, by definition, for the chord that settles them;
 * a sequence leads a listener to expect its pattern to go on; and a progression under way waits for the rest of its functions.
 */
import {
  expectationOfChord,
  type Hypotheses,
  liveOfKind,
  type Raiser,
  type Verdict,
} from "#state/harmonicAnalysis/engine/expectationRaising.ts";
import {
  awaitedChordExpectations,
  dominantOf,
} from "#state/harmonicAnalysis/engine/expectationsOfAwaitedChords.ts";
import { progressionUnderWayExpectations } from "#state/harmonicAnalysis/engine/expectationsOfProgressionsUnderWay.ts";
import { sequenceExpectations } from "#state/harmonicAnalysis/engine/expectationsOfSequences.ts";
import {
  type ChordHypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { liveNumeralsOfChord } from "#state/harmonicAnalysis/engine/liveIndex.ts";
import { isTonicSixFour } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { predominantLeadsToDominant } from "#state/harmonicAnalysis/patterns/functionRules.ts";
import { type Key, keyId } from "#state/harmonicAnalysis/patterns/key.ts";

export const progressionExpectations: Raiser = (heard, hypotheses, reaches) => [
  ...predominantExpectations(heard, hypotheses, reaches),
  ...awaitedChordExpectations(heard, hypotheses, reaches),
  ...sequenceExpectations(heard, hypotheses, reaches),
  ...progressionUnderWayExpectations(heard, hypotheses, reaches),
];

/**
 * A subdominant chord expects a chord of dominant function in its key, or a tonic six-four, which both books hear as a dominant.
 * Another subdominant chord takes the expectation over.
 */
const predominantExpectations: Raiser = (_heard, hypotheses) =>
  liveOfKind(hypotheses, "Numeral").flatMap((numeral) => {
    const chord = hypotheses.get(numeral.chordId);
    if (numeral.harmonicFunction !== "Subdominant") return [];
    if (chord?.kind !== "Chord" || !isLive(chord)) return [];
    const rule = predominantLeadsToDominant;
    const expectation = expectationOfChord(hypotheses, numeral, chord, {
      ground: { kind: "Tendency", rule },
      groundId: rule.id,
      goals: [dominantOf(numeral.key)],
      verdictOn: (next) =>
        verdictAfterPredominant(hypotheses, numeral.key, next),
    });
    return [{ ...expectation, label: `${numeral.numeral.text} to V` }];
  });

function verdictAfterPredominant(
  hypotheses: Hypotheses,
  key: Key,
  next: ChordHypothesis,
): Verdict {
  const numeral = liveNumeralsOfChord(hypotheses, next.id).find(
    (each) => keyId(each.key) === keyId(key),
  );
  if (numeral === undefined) return false;
  const { harmonicFunction } = numeral;
  if (
    harmonicFunction === "Dominant" ||
    isTonicSixFour(next.chord, numeral.numeral, next.bassMember)
  )
    return true;
  return harmonicFunction === "Subdominant" ? undefined : false;
}
