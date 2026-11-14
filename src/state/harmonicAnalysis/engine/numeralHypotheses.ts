/**
 * Roman numerals. A chord and a key whose spans overlap give a numeral wherever the chord has one in the key.
 * The numeral lasts as long as both, and follows its chord when the chord's span changes.
 */
import type {
  ChordHypothesis,
  Hypothesis,
  KeyHypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { functionName } from "#state/harmonicAnalysis/engine/readingWords.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { wordsFor } from "#state/harmonicAnalysis/patterns/chord.ts";
import { functionOf } from "#state/harmonicAnalysis/patterns/harmonicFunction.ts";
import { keyId, keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  diatonicChord,
  numeralConditions,
  numeralOf,
  secondaryDominant,
  secondaryLeadingToneChord,
} from "#state/harmonicAnalysis/patterns/numeral.ts";

/** Every numeral the chords and keys give now, and every earlier one they no longer give, closed. */
export function derivedNumerals(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly NumeralHypothesis[] {
  const all = [...hypotheses.values()];
  const chords = all.filter((each) => each.kind === "Chord");
  const keys = all.filter((each) => each.kind === "Key");
  const found = new Map<string, NumeralHypothesis>();
  for (const chord of chords)
    for (const key of keys) {
      const numeral = numeralFor(chord, key);
      if (numeral !== undefined) found.set(numeral.id, numeral);
    }
  const lost = all.flatMap((each) =>
    each.kind === "Numeral" && !found.has(each.id) && each.status !== "Closed"
      ? [{ ...each, status: "Closed" as const }]
      : [],
  );
  return [...found.values(), ...lost];
}

function numeralFor(
  chord: ChordHypothesis,
  key: KeyHypothesis,
): NumeralHypothesis | undefined {
  const overlaps = chord.end === undefined || chord.end > key.start;
  if (chord.status === "Closed" || !overlaps) return undefined;
  const numeral = numeralOf(chord.chord, key.key, chord.bassMember);
  if (numeral === undefined) return undefined;
  const isDiatonic = numeral.kind === "Diatonic";
  return {
    kind: "Numeral",
    id: `numeral:${chord.id}:${keyId(key.key)}`,
    layer: "Function",
    label: `${nameOf(key.key.tonic)}${key.key.mode === "Minor" ? "m" : ""}: ${numeral.text}`,
    claim: `In ${keyName(key.key)}, the ${wordsFor(chord.chord)} is ${numeral.text}, ${functionName(numeral)}.`,
    pattern: isDiatonic
      ? diatonicChord
      : numeral.text.startsWith("V")
        ? secondaryDominant
        : secondaryLeadingToneChord,
    start: Math.max(chord.start, key.start),
    end: chord.end,
    status: chord.status,
    support: 1,
    restsOn: [chord.id, key.id],
    reasons: [
      {
        condition: isDiatonic
          ? numeralConditions.diatonic
          : numeralConditions.applied,
        isMet: true,
        noteIds: [],
        via: chord.id,
      },
    ],
    numeral,
    key: key.key,
    chordId: chord.id,
    harmonicFunction: functionOf(numeral, chord.chord, chord.bassMember),
  };
}
