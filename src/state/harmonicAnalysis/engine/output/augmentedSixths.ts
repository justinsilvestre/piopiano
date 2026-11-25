/**
 * An augmented sixth chord has the lowered sixth degree of its key in the bass and leads to that key's dominant (Kostka, Payne & Almén, p. 382),
 * so its key lies a major third above its bass, the tonic it holds (p. 383). Heard in another key, the numerals read it by its triad alone,
 * as a borrowed iv in F major for the German sixth on B♭. The screen names such a chord in its own key instead, as Ger⁺⁶ in D minor:
 * the minor key, since augmented sixth chords began in the minor mode (p. 383).
 */
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { functionName } from "#state/harmonicAnalysis/engine/layers/numerals/claimWords.ts";
import {
  nameOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { familyOf, wordsFor } from "#state/harmonicAnalysis/patterns/chord.ts";
import { augmentedSixthChord } from "#state/harmonicAnalysis/patterns/chromaticChord.ts";
import { type Key, keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import { numeralOf } from "#state/harmonicAnalysis/patterns/numeral.ts";

/** The hypothesis, or for a numeral of an augmented sixth chord read in a key it does not belong to, that numeral named in the chord's own key. */
export function withAugmentedSixthNamed(
  hypothesis: Hypothesis,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): Hypothesis {
  if (
    hypothesis.kind !== "Numeral" ||
    hypothesis.numeral.kind === "AugmentedSixth"
  )
    return hypothesis;
  const chord = hypotheses.get(hypothesis.chordId);
  if (chord?.kind !== "Chord" || familyOf(chord.chord) !== "AugmentedSixth")
    return hypothesis;
  const key: Key = { tonic: transposed(chord.chord.root, 2, 4), mode: "Minor" };
  const numeral = numeralOf(chord.chord, key, hypothesis.bassMember);
  if (numeral === undefined) return hypothesis;
  const bass = nameOf(chord.chord.root);
  return {
    ...hypothesis,
    label: `${nameOf(key.tonic)}m: ${numeral.text}`,
    claim: `In ${keyName(key)}, the ${wordsFor(chord.chord)} is ${numeral.text}, ${functionName(numeral)}. It belongs to ${keyName(key)}, whose sixth degree, ${bass}, is its bass, though the music around it is heard in ${keyName(hypothesis.key)}.`,
    pattern: augmentedSixthChord,
    numeral,
    key,
  };
}
