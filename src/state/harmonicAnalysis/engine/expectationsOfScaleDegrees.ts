/**
 * The expectations raised by scale degrees that tend to fall. A key leads a listener to expect its sixth degree, a minor sixth above the tonic,
 * to fall to the fifth, and a chord heard in a key expects the key's fourth degree to fall to the third.
 * A cadential six-four expects the first and third degrees above its bass to fall by step as it moves to V.
 * A note struck again in its line passes its expectation on to the repetition, which raises it anew.
 */
import type { Expectation } from "#state/harmonicAnalysis/engine/expectation.ts";
import {
  expectationOfNote,
  liveOfKind,
  type NoteTendency,
  type Raiser,
} from "#state/harmonicAnalysis/engine/expectationRaising.ts";
import {
  membersOf,
  notesWithin,
  unlessRepeated,
} from "#state/harmonicAnalysis/engine/expectationsOfTendencyTones.ts";
import type {
  ChordHypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  familyOf,
  memberIndexOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { isTonicSixFour } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { minorSixthFalls } from "#state/harmonicAnalysis/patterns/keyRules.ts";
import {
  fourthDegreeFalls,
  loweredSixthFallsInMajor,
  sixFourUpperNotesFall,
} from "#state/harmonicAnalysis/patterns/kostkaRules.ts";
import {
  alterationOf,
  isMinorSixthDegree,
  scaleDegreeOf,
} from "#state/harmonicAnalysis/patterns/scaleDegree.ts";

const SEVENTH = 3;
const FALL_BY_STEP = [-1, -2];

export const noteTendencyExpectations: Raiser = (heard, hypotheses) => [
  ...liveOfKind(hypotheses, "Key").flatMap((key) =>
    notesWithin(heard, key)
      .filter((note) => isMinorSixthDegree(key.key, note.spelling))
      .map((note) =>
        expectationOfNote(heard, key.id, note, sixthFalls(key.key, note)),
      ),
  ),
  ...liveOfKind(hypotheses, "Numeral").flatMap((numeral) => {
    const chord = hypotheses.get(numeral.chordId);
    return chord?.kind === "Chord"
      ? [
          ...fourthsOf(heard, numeral, chord),
          ...sixFourUpperNotesOf(heard, numeral, chord),
        ]
      : [];
  }),
];

/**
 * What the rule expects of the note: that the next note in its line moves by one of the given numbers of half steps, the most expected first,
 * negative for down. Each is a step to the next letter.
 */
export function stepTendency(
  rule: GeneralRule,
  note: ObservedNote,
  semitones: readonly number[],
): NoteTendency {
  const isUp = (semitones[0] ?? 0) > 0;
  return {
    ground: { kind: "Tendency", rule },
    groundId: rule.id,
    steps: semitones.map((each) => ({
      letters: Math.sign(each),
      semitones: each,
    })),
    ...(semitones.length > 1
      ? { inWords: isUp ? "up by step" : "down by step" }
      : {}),
    verdictOn: unlessRepeated(note, (next) =>
      semitones.includes(next - note.midi),
    ),
  };
}

function sixthFalls(key: Key, note: ObservedNote): NoteTendency {
  const rule =
    key.mode === "Major" ? loweredSixthFallsInMajor : minorSixthFalls;
  return stepTendency(rule, note, [-1]);
}

/** The expectations a chord heard in a key raises of the key's fourth degree struck in its span, unless the note is the chord's seventh. */
function fourthsOf(
  heard: Heard,
  numeral: NumeralHypothesis,
  chord: ChordHypothesis,
): readonly Expectation[] {
  const key = numeral.key;
  const toThird = key.mode === "Major" ? -1 : -2;
  return notesWithin(heard, numeral)
    .filter(
      (note) =>
        scaleDegreeOf(key, note.spelling) === 4 &&
        alterationOf(key, note.spelling) === 0 &&
        !isSeventhOf(chord, note),
    )
    .map((note) =>
      expectationOfNote(
        heard,
        numeral.id,
        note,
        stepTendency(fourthDegreeFalls, note, [toThird]),
      ),
    );
}

function isSeventhOf(chord: ChordHypothesis, note: ObservedNote): boolean {
  const family = familyOf(chord.chord);
  return (
    (family === "Seventh" || family === "Ninth") &&
    memberIndexOf(chord.chord, note.pitchClass) === SEVENTH
  );
}

/** The expectations a tonic six-four raises of its members on the key's first and third degrees. */
function sixFourUpperNotesOf(
  heard: Heard,
  numeral: NumeralHypothesis,
  chord: ChordHypothesis,
): readonly Expectation[] {
  if (!isTonicSixFour(chord.chord, numeral.numeral, chord.bassMember))
    return [];
  return membersOf(heard, chord)
    .filter((note) =>
      [1, 3].includes(scaleDegreeOf(numeral.key, note.spelling)),
    )
    .map((note) =>
      expectationOfNote(
        heard,
        numeral.id,
        note,
        stepTendency(sixFourUpperNotesFall, note, FALL_BY_STEP),
      ),
    );
}
