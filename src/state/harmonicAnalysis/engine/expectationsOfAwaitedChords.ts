/**
 * The expectations of readings whose definitions wait for the chord after the one they open on.
 * A cadential six-four is one only if V or V⁷ in root position follows it over the same bass, and a tonicization only if the triad its applied chord leads to follows.
 * Each opens on its first chord and settles once the chord after it begins: met by the chords it then rests on, gone against by any other.
 */
import type {
  Expectation,
  Ground,
} from "#state/harmonicAnalysis/engine/expectation.ts";
import { allOfKind } from "#state/harmonicAnalysis/engine/expectationOfReading.ts";
import {
  expectationOfChord,
  type Hypotheses,
  type Raiser,
} from "#state/harmonicAnalysis/engine/expectationRaising.ts";
import {
  type Hypothesis,
  isLive,
  type NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { transposed } from "#state/harmonicAnalysis/observations/pitch.ts";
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

export const awaitedChordExpectations: Raiser = (_heard, hypotheses) => [
  ...allOfKind(hypotheses, "EmbellishingChord").flatMap((sixFour) =>
    sixFour.role === "Cadential"
      ? awaitedAfter(hypotheses, sixFour, {
          ground: {
            kind: "Definition",
            pattern: cadentialSixFour,
            condition: embellishingChordConditions.sixFourResolves,
          },
          goalOf: (numeral) => dominantOf(numeral.key),
          labelOf: (numeral) => `${numeral.numeral.text} to V`,
        })
      : [],
  ),
  ...allOfKind(hypotheses, "Tonicization").flatMap((each) =>
    awaitedAfter(hypotheses, each, {
      ground: {
        kind: "Definition",
        pattern: tonicization,
        condition: numeralConditions.tonicized,
      },
      goalOf: (numeral, chord) => appliedTarget(chord, numeral.key),
      labelOf: ({ numeral }) =>
        `${numeral.text} to ${numeral.text.split("/")[1] ?? ""}`,
    }),
  ),
];

/** The root-position triad on the key's fifth degree. */
export function dominantOf(key: Key): Chord {
  return { root: transposed(key.tonic, 4, 7), quality: "Major" };
}

type Awaiting = Readonly<{
  ground: Ground;
  goalOf: (numeral: NumeralHypothesis, chord: Chord) => Chord | undefined;
  labelOf: (numeral: NumeralHypothesis) => string;
}>;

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
    reading.restsOn.slice(1).flatMap((id) => {
      const each = hypotheses.get(id);
      return each?.kind === "Numeral" ? [each.chordId] : [];
    }),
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
