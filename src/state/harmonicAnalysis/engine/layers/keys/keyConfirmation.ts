/**
 * Whether a phrase confirms a change of key. A change of key is a modulation once a cadence in the new key confirms it,
 * and is heard as a tonicization until then (Burstein & Straus, pp. 368 and 374; Kostka, Payne & Almén, p. 299).
 * The cadence must end a phrase: a few chords of a new key in the middle of a phrase are a tonicization (Burstein & Straus, p. 374).
 */

import {
  type ChordHypothesis,
  type Hypothesis,
  isLive,
  isOfferedBehind,
  type KeyHypothesis,
  type PhraseHypothesis,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  firstMemberInBass,
  lastMemberInBass,
} from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import { meeting } from "#state/harmonicAnalysis/engine/revision.ts";
import { isAuthenticArrival } from "#state/harmonicAnalysis/patterns/cadence.ts";
import { familyOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { numeralOf } from "#state/harmonicAnalysis/patterns/numeral.ts";

export const confirmationCondition =
  "A phrase that the change of key belongs to ends with an authentic cadence in the key.";

/**
 * The condition met when one of the phrases confirms the key: its cadence goes from the key's V or vii° to its tonic triad,
 * and the change of key begins within the phrase and no later than that V or vii°.
 */
export function confirmationBy(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  phrases: readonly PhraseHypothesis[],
  key: KeyHypothesis,
): Reason | undefined {
  const confirming = phrases.find(
    (each) =>
      each.start <= key.start &&
      authenticApproachesTo(hypotheses, key.key, each.goal).some(
        (approach) => approach.start >= key.start,
      ),
  );
  if (confirming === undefined) return undefined;
  return {
    condition: confirmationCondition,
    isMet: true,
    noteIds: [],
    via: confirming.id,
  };
}

/** The live chords that end at the goal as the key's V or vii°, where a tonic triad of the key begins. */
function authenticApproachesTo(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  key: Key,
  goal: number,
): readonly ChordHypothesis[] {
  // The chords around the goal may have settled, so they are looked up by place.
  const chords = meeting(hypotheses, ["Chord"], goal, goal).flatMap((each) =>
    each.kind === "Chord" && isLive(each) && !isOfferedBehind(each)
      ? [each]
      : [],
  );
  const numeral = (chord: ChordHypothesis, member: number) =>
    numeralOf(chord.chord, key, member);
  const tonics = chords.filter(
    (each) => each.start === goal && familyOf(each.chord) === "Triad",
  );
  return chords.filter(
    (approach) =>
      approach.end === goal &&
      tonics.some((tonic) =>
        isAuthenticArrival(
          numeral(approach, lastMemberInBass(approach)),
          numeral(tonic, firstMemberInBass(tonic)),
        ),
      ),
  );
}
