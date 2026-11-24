/**
 * Roman numerals. A chord and a key whose spans overlap give a numeral wherever the chord has one in the key and the key is heard where the numeral begins (see `keyStanding.ts`).
 * The numeral lasts as long as both, and follows its chord when the chord's span changes.
 * Its inversion is the member the joint path's bass gives the chord (see `bassUnder.ts`), so a chord whose bass moves to another member
 * gives a numeral for each stretch over one member, as I and I⁶₄ within one tonic.
 * A numeral already given whose key is no longer heard where it begins is set aside, and is given again once the key is heard there again.
 */

import {
  isKnownLive,
  setAsideWithKey,
} from "#state/harmonicAnalysis/engine/dependence.ts";
import type {
  ChordHypothesis,
  Hypothesis,
  KeyHypothesis,
  NumeralHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  bassUnderAt,
  inversionStretchesOf,
} from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import { pedalNotesFinder } from "#state/harmonicAnalysis/engine/layers/embellishments/pedalHypotheses.ts";
import type { KeyStanding } from "#state/harmonicAnalysis/engine/layers/keys/keyStanding.ts";
import { functionName } from "#state/harmonicAnalysis/engine/layers/numerals/claimWords.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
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
  const ranges = withRanges(
    changedRanges(
      changes,
      hypotheses,
      (each) => each.kind === "Chord" || each.kind === "Key",
      latest,
    ),
    standing.movedRanges,
  );
  // A settled chord is worked from again only where a chord, or the span or standing of a key, changed around it.
  const settledRanges = withRanges(
    changedRanges(
      spanChanges(changes, hypotheses),
      hypotheses,
      (each) => each.kind === "Chord" || each.kind === "Key",
      latest,
    ),
    standing.movedRanges,
  );
  const chords = hypotheses.inFirstSetOrder([
    ...hypotheses.ofKind("Chord"),
    ...settledRanges.merged.flatMap(([low, high]) =>
      hypotheses.settledMeeting("Chord", low - 1, high + 1),
    ),
  ]);
  const near = anchorsNear(
    [...new Set(chords)].filter(isLive),
    changes,
    ranges,
  );
  const isBest = (key: Hypothesis) => Number(bestKeyIds.has(key.id));
  // The keys over a chord may have settled, so they are looked up by place, once for the chords that span the same events.
  const keysBySpan = new Map<string, readonly KeyHypothesis[]>();
  const keysOver = (chord: ChordHypothesis) => {
    const span = `${chord.start}:${chord.end ?? latest}`;
    const known = keysBySpan.get(span);
    if (known !== undefined) return known;
    const keys = hypotheses
      .meeting(["Key"], chord.start, chord.end ?? latest)
      .flatMap((each) => (each.kind === "Key" && isLive(each) ? [each] : []))
      .sort((first, second) => isBest(first) - isBest(second));
    keysBySpan.set(span, keys);
    return keys;
  };
  const pedalNotesAbove = pedalNotesFinder(hypotheses.ofKind("Pedal"));
  const found = new Map<string, NumeralHypothesis>();
  for (const chord of [...new Set(chords)].filter(
    (each) => isLive(each) && near.has(each.id),
  ))
    if (chord.kind === "Chord")
      for (const key of keysOver(chord))
        for (const numeral of numeralsFor(chord, key, pedalNotesAbove(chord)))
          if (standing.supports(numeral, key)) found.set(numeral.id, numeral);
          else if (
            !found.has(numeral.id) &&
            isKnownLive(hypotheses, numeral.id)
          )
            found.set(numeral.id, setAsideWithKey(numeral));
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

/** The changes of chords, and of keys only where a key's span or whether it is live changed: what a numeral reads of its key. */
function spanChanges(changes: Changes, hypotheses: Revision): Changes {
  return new Map(
    [...changes].filter(([id, earlier]) => {
      const now = hypotheses.get(id);
      return (
        (earlier ?? now)?.kind !== "Key" ||
        earlier === undefined ||
        now === undefined ||
        earlier.start !== now.start ||
        earlier.end !== now.end ||
        isLive(earlier) !== isLive(now)
      );
    }),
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

/** The chord's numerals in the key, one for each stretch of its span over one member in the bass that the key's span meets. */
function numeralsFor(
  chord: ChordHypothesis,
  key: KeyHypothesis,
  pedalNoteIds: ReadonlySet<number>,
): readonly NumeralHypothesis[] {
  if (!isLive(chord)) return [];
  return inversionStretchesOf(chord).flatMap((stretch, index) => {
    const overlaps =
      (stretch.to === undefined || stretch.to > key.start) &&
      (key.end === undefined || key.end > stretch.from);
    if (!overlaps) return [];
    const noteId = bassUnderAt(chord, stretch.from)?.noteId;
    const isAbovePedal = noteId !== undefined && pedalNoteIds.has(noteId);
    const numeral = numeralFor(chord, key, stretch, {
      isFirst: index === 0,
      isAbovePedal,
    });
    return numeral === undefined ? [] : [numeral];
  });
}

/**
 * The chord's numeral in the key over one stretch of its span. Above a pedal it is named without an inversion (Kostka, Payne & Almén, p. 210),
 * though it keeps the member in its bass, which what rests on it reads.
 */
function numeralFor(
  chord: ChordHypothesis,
  key: KeyHypothesis,
  stretch: Readonly<{ from: number; to: number | undefined; member: number }>,
  {
    isFirst,
    isAbovePedal,
  }: Readonly<{ isFirst: boolean; isAbovePedal: boolean }>,
): NumeralHypothesis | undefined {
  const numeral = numeralOf(chord.chord, key.key, stretch.member);
  if (numeral === undefined) return undefined;
  const place = isFirst ? "" : `@${stretch.from}`;
  const text = isAbovePedal
    ? (numeralOf(chord.chord, key.key, 0)?.text ?? numeral.text)
    : numeral.text;
  const abovePedal = isAbovePedal ? ", above a pedal" : "";
  return {
    kind: "Numeral",
    id: `numeral:${chord.id}${place}:${keyId(key.key)}`,
    layer: "Function",
    label: `${nameOf(key.key.tonic)}${key.key.mode === "Minor" ? "m" : ""}: ${text}`,
    claim: `In ${keyName(key.key)}, the ${wordsFor(chord.chord)} is ${text}, ${functionName(numeral)}${abovePedal}.`,
    pattern: patternOfNumeral(numeral),
    start: Math.max(stretch.from, key.start),
    end: stretch.to,
    status: stretch.to === undefined ? chord.status : "Ended",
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
    bassMember: stretch.member,
    harmonicFunction: functionOf(numeral, chord.chord, stretch.member),
  };
}
