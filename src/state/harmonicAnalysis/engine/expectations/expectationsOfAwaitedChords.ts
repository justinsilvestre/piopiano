/**
 * The expectations of readings whose definitions wait for the chord after the one they open on.
 * A cadential six-four is one only if V or V⁷ in root position follows it over the same bass, and a tonicization only if the triad its applied chord leads to follows.
 * Each opens on its first chord and settles once the chord after it begins: met by the chords it then rests on, gone against by any other.
 * A tonicization that reaches V through a cadential six-four rests on that six-four, which then meets it.
 */

import type {
  Expectation,
  Ground,
} from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import { allOfKind } from "#state/harmonicAnalysis/engine/expectations/expectationOfReading.ts";
import {
  expectationOfChord,
  type Hypotheses,
  type Raiser,
} from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import {
  chordsAfterReads,
  type RaiserBySource,
  raiserOf,
  raisingOf,
} from "#state/harmonicAnalysis/engine/expectations/expectationSources.ts";
import {
  type Hypothesis,
  isLive,
  type NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { sixFourReadingIds } from "#state/harmonicAnalysis/engine/layers/numerals/cadentialSixFourHypotheses.ts";
import { transposed } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  cadentialSixFour,
  embellishingChordConditions,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  appliedTarget,
  numeralConditions,
  tonicization,
} from "#state/harmonicAnalysis/patterns/numeral.ts";

const sixFourAwaiting: Awaiting = {
  ground: {
    kind: "Definition",
    pattern: cadentialSixFour,
    condition: embellishingChordConditions.sixFourResolves,
  },
  goalOf: (numeral) => dominantOf(numeral.key),
  labelOf: (numeral) => `${numeral.numeral.text} to V`,
};

const tonicizationAwaiting: Awaiting = {
  ground: {
    kind: "Definition",
    pattern: tonicization,
    condition: numeralConditions.tonicized,
  },
  goalOf: (numeral, chord) => appliedTarget(chord, numeral.key),
  labelOf: ({ numeral }) =>
    `${numeral.text} to ${numeral.text.split("/")[1] ?? ""}`,
};

export const awaitedChordRaisers: readonly RaiserBySource[] = [
  (_heard, hypotheses) =>
    raisingOf({
      // A cadential six-four heard only as part of the V it embellishes awaits nothing, since that V is already heard.
      sources: allOfKind(hypotheses, "EmbellishingChord").filter(
        (each) =>
          each.role === "Cadential" &&
          sixFourReadingIds(hypotheses, each).length > 0,
      ),
      raise: (sixFour) => awaitedAfter(hypotheses, sixFour, sixFourAwaiting),
      readsOf: (sixFour) => awaitedReads(hypotheses, sixFour),
    }),
  (_heard, hypotheses) =>
    raisingOf({
      sources: allOfKind(hypotheses, "Tonicization"),
      raise: (each) => awaitedAfter(hypotheses, each, tonicizationAwaiting),
      readsOf: (each) => awaitedReads(hypotheses, each),
    }),
];

export const awaitedChordExpectations: Raiser = raiserOf(awaitedChordRaisers);

/** The root-position triad on the key's fifth degree. */
export function dominantOf(key: Key): Chord {
  return { root: transposed(key.tonic, 4, 7), quality: "Major" };
}

type Awaiting = Readonly<{
  ground: Ground;
  goalOf: (numeral: NumeralHypothesis, chord: Chord) => Chord | undefined;
  labelOf: (numeral: NumeralHypothesis) => string;
}>;

/** What the reading's expectation reads: the numerals it rests on, the chord it opens on, and the chords after that one. */
function awaitedReads(
  hypotheses: Hypotheses,
  reading: Hypothesis,
): readonly string[] {
  const numeral = hypotheses.get(reading.restsOn[0] ?? "");
  if (numeral?.kind !== "Numeral") return reading.restsOn;
  return [
    ...reading.restsOn,
    numeral.chordId,
    ...chordsAfterReads(hypotheses.get(numeral.chordId)),
  ];
}

/**
 * The expectation of a reading that rests first on the numeral of the chord it opens on, then on the numerals of the chords that met it.
 * A reading closed once its chord has ended, while that chord and its numeral still stand, was closed by the chord that followed.
 */
function awaitedAfter(
  hypotheses: Hypotheses,
  reading: Hypothesis,
  { ground, goalOf, labelOf }: Awaiting,
): readonly Expectation[] {
  const numeral = hypotheses.get(reading.restsOn[0] ?? "");
  if (numeral?.kind !== "Numeral" || !isLive(numeral)) return [];
  const chord = hypotheses.get(numeral.chordId);
  if (chord?.kind !== "Chord" || !isLive(chord)) return [];
  const isClosedByWhatFollowed =
    reading.status === "Closed" && chord.end !== undefined;
  if (!isLive(reading) && !isClosedByWhatFollowed) return [];
  const metBy = new Set(
    reading.restsOn.slice(1).flatMap((id) => chordIdsMeeting(hypotheses, id)),
  );
  const goal = goalOf(numeral, chord.chord);
  const expectation = expectationOfChord(hypotheses, reading, chord, {
    ground,
    groundId: ground.kind === "Definition" ? ground.pattern.id : "",
    goals: goal === undefined ? [] : [goal],
    verdictOn: (next) => metBy.has(next.id),
  });
  return [{ ...expectation, label: labelOf(numeral) }];
}

/** The chords a ground of an awaited reading names: a numeral's chord, or the chords of a cadential six-four's readings of its six-four. */
function chordIdsMeeting(
  hypotheses: Hypotheses,
  id: string,
): readonly string[] {
  const ground = hypotheses.get(id);
  if (ground?.kind === "Numeral") return [ground.chordId];
  if (ground?.kind !== "EmbellishingChord") return [];
  return sixFourReadingIds(hypotheses, ground).flatMap((each) =>
    chordIdsMeeting(hypotheses, each),
  );
}
