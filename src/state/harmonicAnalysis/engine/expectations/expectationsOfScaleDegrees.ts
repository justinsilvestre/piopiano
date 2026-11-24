/**
 * The expectations raised by scale degrees that tend to fall. A major key leads a listener to expect a sixth degree lowered by an accidental
 * to fall to the fifth, and so does a subdominant chord of a minor key of the sixth degree it holds.
 * A chord heard in a key expects the key's fourth degree above the bass to fall to the third.
 * A cadential six-four expects the first and third degrees above its bass to fall by step as it moves to V.
 * A note struck again in its line passes its expectation on to the repetition, which raises it anew.
 */
import type { Reaches } from "#state/harmonicAnalysis/engine/expectations/answerReach.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import {
  expectationOfNote,
  liveOfKind,
  type NoteTendency,
  type Raiser,
} from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import { ExpectationRuns } from "#state/harmonicAnalysis/engine/expectations/expectationRuns.ts";
import {
  type RaiserBySource,
  raiserOf,
  raisingOf,
} from "#state/harmonicAnalysis/engine/expectations/expectationSources.ts";
import {
  ExpectationsKept,
  isSpanHeard,
} from "#state/harmonicAnalysis/engine/expectations/expectationsKept.ts";
import {
  membersOf,
  notesWithin,
  notesWithinHindsight,
  unlessRepeated,
} from "#state/harmonicAnalysis/engine/expectations/expectationsOfTendencyTones.ts";
import type {
  ChordHypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  bassAt,
  type Heard,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  familyOf,
  memberIndexOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { isTonicSixFour } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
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

const keptOfKeys = new ExpectationRuns();
const keptOfNumerals = new ExpectationsKept();

export const noteTendencyRaisers: readonly RaiserBySource[] = [
  (heard, hypotheses, reaches) =>
    raisingOf({
      sources: liveOfKind(hypotheses, "Key").filter(
        (key) => key.key.mode === "Major",
      ),
      raise: (key) =>
        keptOfKeys.of(
          heard,
          key.id,
          notesWithinHindsight(heard, key),
          (note) =>
            isMinorSixthDegree(key.key, note.spelling)
              ? [
                  expectationOfNote(
                    heard,
                    key.id,
                    note,
                    stepTendency(loweredSixthFallsInMajor, note, [-1]),
                    reaches,
                  ),
                ]
              : [],
        ),
      readsSpan: true,
    }),
  (heard, hypotheses, reaches) =>
    raisingOf({
      sources: liveOfKind(hypotheses, "Numeral"),
      raise: (numeral) => {
        const chord = hypotheses.get(numeral.chordId);
        return chord?.kind === "Chord"
          ? keptOfNumerals.of(
              heard,
              [numeral, chord],
              isSpanHeard(heard, numeral),
              () => [
                ...minorSixthsOf(heard, numeral, chord, reaches),
                ...fourthsOf(heard, numeral, chord, reaches),
                ...sixFourUpperNotesOf(heard, numeral, chord, reaches),
              ],
            )
          : [];
      },
      readsOf: (numeral) => [numeral.chordId],
      readsSpan: true,
    }),
];

export const noteTendencyExpectations: Raiser = raiserOf(noteTendencyRaisers);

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

/** The expectations a subdominant chord of a minor key raises of its members on the key's sixth degree, a minor sixth above the tonic. */
function minorSixthsOf(
  heard: Heard,
  numeral: NumeralHypothesis,
  chord: ChordHypothesis,
  reaches: Reaches,
): readonly Expectation[] {
  const isSubdominantInMinor =
    numeral.key.mode === "Minor" && numeral.harmonicFunction === "Subdominant";
  if (!isSubdominantInMinor) return [];
  return membersOf(heard, chord)
    .filter((note) => isMinorSixthDegree(numeral.key, note.spelling))
    .map((note) =>
      expectationOfNote(
        heard,
        numeral.id,
        note,
        stepTendency(minorSixthFalls, note, [-1]),
        reaches,
      ),
    );
}

/**
 * The expectations a chord heard in a key raises of the key's fourth degree struck in its span above the bass, unless the note is the chord's seventh.
 * The rule is one of melody writing, and a bass on the fourth degree as often rises to the fifth under a dominant.
 */
function fourthsOf(
  heard: Heard,
  numeral: NumeralHypothesis,
  chord: ChordHypothesis,
  reaches: Reaches,
): readonly Expectation[] {
  const key = numeral.key;
  const toThird = key.mode === "Major" ? -1 : -2;
  return notesWithin(heard, numeral)
    .filter(
      (note) =>
        scaleDegreeOf(key, note.spelling) === 4 &&
        alterationOf(key, note.spelling) === 0 &&
        bassAt(heard, note.eventIndex)?.id !== note.id &&
        !isSeventhOf(chord, note),
    )
    .map((note) =>
      expectationOfNote(
        heard,
        numeral.id,
        note,
        stepTendency(fourthDegreeFalls, note, [toThird]),
        reaches,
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
  reaches: Reaches,
): readonly Expectation[] {
  if (!isTonicSixFour(chord.chord, numeral.numeral, numeral.bassMember))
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
        {
          ...stepTendency(sixFourUpperNotesFall, note, FALL_BY_STEP),
          inKey: numeral.key,
        },
        reaches,
      ),
    );
}
