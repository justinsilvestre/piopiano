/**
 * The expectation a dominant raises of the chord that follows it. A chord heard in a key as its dominant leads a listener to expect the tonic chord,
 * or the chord on the sixth degree in its place, and an applied dominant the chord it is applied to (see `patterns/tendency.ts`).
 * Another dominant of the same chord, such as V⁷ after V, takes the expectation over.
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
import {
  isLive,
  type NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  dominantExpectation,
  dominantResolves,
  submediantOf,
} from "#state/harmonicAnalysis/patterns/tendency.ts";

export const dominantRaisers: readonly RaiserBySource[] = [
  (_heard, hypotheses) =>
    raisingOf({
      sources: liveOfKind(hypotheses, "Numeral"),
      raise: (numeral) => expectationsOfDominant(hypotheses, numeral),
      readsOf: (numeral) => [
        numeral.chordId,
        ...chordsAfterReads(hypotheses.get(numeral.chordId)),
      ],
    }),
];

export const dominantExpectations: Raiser = raiserOf(dominantRaisers);

/** The expectation the numeral raises of the chord after its own, if it hears that chord as a dominant. */
function expectationsOfDominant(
  hypotheses: Hypotheses,
  numeral: NumeralHypothesis,
): readonly Expectation[] {
  const chord = hypotheses.get(numeral.chordId);
  if (chord?.kind !== "Chord" || !isLive(chord)) return [];
  const { key } = numeral;
  const tendency = dominantExpectation(chord.chord, key);
  const goal = tendency?.projected[0];
  if (tendency === undefined || goal === undefined) return [];
  const substitutes =
    numeral.numeral.kind === "Diatonic" ? [submediantOf(key)] : [];
  const goals = [goal, ...substitutes];
  const leadsTo = (next: Chord) => dominantExpectation(next, key)?.projected[0];
  return [
    expectationOfChord(hypotheses, numeral, chord, {
      ground: { kind: "Tendency", rule: dominantResolves },
      groundId: dominantResolves.id,
      goals,
      verdictOn: (next) => {
        if (goals.some((each) => hasRootOf(next.chord, each))) return true;
        const onward = leadsTo(next.chord);
        return onward !== undefined && hasRootOf(onward, goal)
          ? undefined
          : false;
      },
    }),
  ];
}

function hasRootOf(chord: Chord, other: Chord): boolean {
  return pitchClassOf(chord.root) === pitchClassOf(other.root);
}
