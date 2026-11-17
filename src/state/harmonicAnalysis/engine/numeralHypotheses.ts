/**
 * Roman numerals. A chord and a key whose spans overlap give a numeral wherever the chord has one in the key and the key is heard where the numeral begins (see `keyStanding.ts`).
 * The numeral lasts as long as both, and follows its chord when the chord's span changes.
 * A numeral already given whose key is no longer heard where it begins is set aside, and is given again once the key is heard there again.
 */

import { functionName } from "#state/harmonicAnalysis/engine/claimWords.ts";
import {
  isKnownLive,
  setAsideWithKey,
} from "#state/harmonicAnalysis/engine/dependence.ts";
import type {
  ChordHypothesis,
  KeyHypothesis,
  NumeralHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { KeyStanding } from "#state/harmonicAnalysis/engine/keyStanding.ts";
import {
  anchorsNear,
  changedRanges,
  rebuiltFrom,
  withRanges,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import type {
  Changes,
  Revision,
} from "#state/harmonicAnalysis/engine/revision.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { wordsFor } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  augmentedChord,
  augmentedSixthChord,
  borrowedChord,
  neapolitanChord,
} from "#state/harmonicAnalysis/patterns/chromaticChord.ts";
import { functionOf } from "#state/harmonicAnalysis/patterns/harmonicFunction.ts";
import { keyId, keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  diatonicChord,
  type Numeral,
  numeralConditions,
  numeralOf,
  secondaryDominant,
  secondaryLeadingToneChord,
} from "#state/harmonicAnalysis/patterns/numeral.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";

/**
 * The numerals of the chords near what changed, and, closed, those they gave before and no longer give.
 * Where more than one hypothesis holds the same key over a chord, as when the analysis weighs where a change of key began,
 * the numeral rests on the one on the best path of keys, so a key joining or leaving that path counts as a change.
 */
export function derivedNumerals(
  hypotheses: Revision,
  changes: Changes,
  latest: number,
  standing: KeyStanding,
): readonly NumeralHypothesis[] {
  const { bestKeyIds } = standing;
  const chords = hypotheses.ofKind("Chord").filter(isLive);
  const keys = hypotheses
    .ofKind("Key")
    .filter(isLive)
    .sort(
      (first, second) =>
        Number(bestKeyIds.has(first.id)) - Number(bestKeyIds.has(second.id)),
    );
  const ranges = withRanges(
    changedRanges(
      changes,
      hypotheses,
      (each) => each.kind === "Chord" || each.kind === "Key",
      latest,
    ),
    standing.movedRanges,
  );
  const near = anchorsNear(chords, changes, ranges);
  const found = new Map<string, NumeralHypothesis>();
  for (const chord of chords.filter((each) => near.has(each.id)))
    for (const key of keys) {
      const numeral = numeralFor(chord, key);
      if (numeral === undefined) continue;
      if (standing.supports(numeral, key)) found.set(numeral.id, numeral);
      else if (!found.has(numeral.id) && isKnownLive(hypotheses, numeral.id))
        found.set(numeral.id, setAsideWithKey(numeral));
    }
  return rebuiltFrom(
    found,
    hypotheses.ofKind("Numeral"),
    (each) => each.chordId,
    near,
  ).map((each) =>
    each.status === "Closed" && !found.has(each.id)
      ? { ...each, reasons: [closedReasonOf(hypotheses, each)] }
      : each,
  );
}

/** Why a numeral no longer holds: its chord is no longer heard, or the music where the chord sounds is no longer heard in its key. */
function closedReasonOf(
  hypotheses: Revision,
  numeral: NumeralHypothesis,
): Reason {
  const chord = hypotheses.get(numeral.chordId);
  const isChordHeard = chord !== undefined && isLive(chord);
  return {
    condition: isChordHeard
      ? `The music here is no longer heard in ${keyName(numeral.key)}.`
      : "Its chord is no longer heard this way.",
    isMet: false,
    isFinding: true,
    noteIds: [],
  };
}

function patternOfNumeral(numeral: Numeral): Pattern {
  switch (numeral.kind) {
    case "Diatonic":
      return diatonicChord;
    case "Applied":
      return numeral.text.startsWith("V")
        ? secondaryDominant
        : secondaryLeadingToneChord;
    case "Borrowed":
      return borrowedChord;
    case "Neapolitan":
      return neapolitanChord;
    case "AugmentedSixth":
      return augmentedSixthChord;
    case "Augmented":
      return augmentedChord;
  }
}

function numeralFor(
  chord: ChordHypothesis,
  key: KeyHypothesis,
): NumeralHypothesis | undefined {
  const overlaps =
    (chord.end === undefined || chord.end > key.start) &&
    (key.end === undefined || key.end > chord.start);
  if (!isLive(chord) || !overlaps) return undefined;
  const numeral = numeralOf(chord.chord, key.key, chord.bassMember);
  if (numeral === undefined) return undefined;
  return {
    kind: "Numeral",
    id: `numeral:${chord.id}:${keyId(key.key)}`,
    layer: "Function",
    label: `${nameOf(key.key.tonic)}${key.key.mode === "Minor" ? "m" : ""}: ${numeral.text}`,
    claim: `In ${keyName(key.key)}, the ${wordsFor(chord.chord)} is ${numeral.text}, ${functionName(numeral)}.`,
    pattern: patternOfNumeral(numeral),
    start: Math.max(chord.start, key.start),
    end: chord.end,
    status: chord.status,
    fit: 1,
    restsOn: [chord.id, key.id],
    reasons: [
      {
        condition: numeralConditions[numeral.kind],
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
