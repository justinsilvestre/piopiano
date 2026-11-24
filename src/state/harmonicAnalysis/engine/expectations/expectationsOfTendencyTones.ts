/**
 * The expectations raised by tendency tones. A key leads a listener to expect each of its leading tones to rise to the tonic,
 * a dominant chord heard in a key expects the same more strongly of its leading tone in an outer voice,
 * and a seventh chord expects its seventh to fall by step. See `patterns/tendency.ts` for the rules.
 * A note struck again in its line passes its expectation on to the repetition, which raises it anew.
 */

import type { Reaches } from "#state/harmonicAnalysis/engine/expectations/answerReach.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import {
  expectationOfNote,
  type Hypotheses,
  liveOfKind,
  type NoteTendency,
  type Raiser,
  type Verdict,
} from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import { ExpectationRuns } from "#state/harmonicAnalysis/engine/expectations/expectationRuns.ts";
import {
  type RaiserBySource,
  raiserOf,
  raisingOf,
} from "#state/harmonicAnalysis/engine/expectations/expectationSources.ts";
import { ExpectationsKept } from "#state/harmonicAnalysis/engine/expectations/expectationsKept.ts";
import type {
  ChordHypothesis,
  Hypothesis,
  KeyHypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { memberInBassAt } from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import {
  bassAt,
  type Heard,
  noteOf,
  previousInLine,
  topAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { notesStruckBetween } from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { isStep } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { hindsightStart } from "#state/harmonicAnalysis/engine/ranking/hindsight.ts";
import {
  familyOf,
  memberIndexOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  chordalSeventhFalls,
  leadingToneExpectation,
  leadingToneOf,
  leadingToneRises,
  outerLeadingToneRises,
  seventhExpectation,
} from "#state/harmonicAnalysis/patterns/tendency.ts";

const SEVENTH = 3;

const keptOfKeys = new ExpectationRuns();
const keptOfNumerals = new ExpectationsKept();
const keptOfChords = new ExpectationsKept();

export const tendencyToneRaisers: readonly RaiserBySource[] = [
  (heard, hypotheses, reaches) =>
    raisingOf({
      sources: liveOfKind(hypotheses, "Key"),
      raise: (key) =>
        keptOfKeys.of(
          heard,
          key.id,
          notesWithinHindsight(heard, key),
          (note) => {
            const tendency = risingOf(heard, key.key, note, leadingToneRises);
            return tendency === undefined
              ? []
              : [expectationOfNote(heard, key.id, note, tendency, reaches)];
          },
        ),
      readsSpan: true,
    }),
  (heard, hypotheses, reaches) =>
    raisingOf({
      sources: liveOfKind(hypotheses, "Numeral"),
      raise: (numeral) =>
        keptOfNumerals.of(
          heard,
          [numeral, hypotheses.get(numeral.chordId)],
          true,
          () => outerLeadingTonesOf(heard, hypotheses, numeral, reaches),
        ),
      readsOf: (numeral) => [numeral.chordId],
    }),
  (heard, hypotheses, reaches) =>
    raisingOf({
      sources: liveOfKind(hypotheses, "Chord"),
      raise: (chord) =>
        keptOfChords.of(heard, [chord], true, () =>
          seventhsOf(heard, chord, reaches),
        ),
    }),
];

export const tendencyToneExpectations: Raiser = raiserOf(tendencyToneRaisers);

/**
 * What the rule expects of the note, if the note is the key's leading tone: the tonic a half step above.
 * A line falling by step from the tonic through the leading tone releases it, and so does any other motion of a leading tone in an inner voice.
 */
function risingOf(
  heard: Heard,
  key: Key,
  note: ObservedNote,
  rule: GeneralRule,
): NoteTendency | undefined {
  if (note.pitchClass !== leadingToneOf(key)) return undefined;
  const tendency = leadingToneExpectation(key, {
    before: previousInLine(heard, note)?.midi,
    note: note.midi,
  });
  const isHeldToIt =
    rule === outerLeadingToneRises || isInOuterVoice(heard, note);
  return (
    tendency && {
      ground: { kind: "Tendency", rule },
      groundId: rule.id,
      steps: [{ letters: 1, semitones: 1 }],
      verdictOn: unlessRepeated(
        note,
        isHeldToIt ? tendency.isMetBy : unlessGoneAgainst(tendency.isMetBy),
      ),
    }
  );
}

/**
 * The verdict, except that going against the expectation releases it. A leading tone in an inner voice need not rise
 * (Burstein & Straus, pp. 157, 164): it may leap down to the fifth of the tonic chord or up to its third (Kostka, Payne & Almén, pp. 83–84, 222).
 */
function unlessGoneAgainst(
  verdictOn: (nextMidi: number) => Verdict,
): (nextMidi: number) => Verdict {
  return (next) => (verdictOn(next) === false ? undefined : verdictOn(next));
}

/** The expectations a dominant chord of a key raises of its leading tones struck in the highest or the lowest voice. */
function outerLeadingTonesOf(
  heard: Heard,
  hypotheses: Hypotheses,
  numeral: NumeralHypothesis,
  reaches: Reaches,
): readonly Expectation[] {
  const chord = hypotheses.get(numeral.chordId);
  const isDominantOfKey =
    numeral.harmonicFunction === "Dominant" &&
    numeral.numeral.kind === "Diatonic";
  if (chord?.kind !== "Chord" || !isDominantOfKey) return [];
  return membersOf(heard, chord)
    .filter(
      (note) =>
        isWithin(numeral, note.eventIndex) && isInOuterVoice(heard, note),
    )
    .flatMap((note) => {
      const tendency = risingOf(
        heard,
        numeral.key,
        note,
        outerLeadingToneRises,
      );
      return tendency === undefined
        ? []
        : [expectationOfNote(heard, numeral.id, note, tendency, reaches)];
    });
}

function seventhsOf(
  heard: Heard,
  chord: ChordHypothesis,
  reaches: Reaches,
): readonly Expectation[] {
  const family = familyOf(chord.chord);
  if (family !== "Seventh" && family !== "Ninth") return [];
  return membersOf(heard, chord)
    .filter((note) => memberIndexOf(chord.chord, note.pitchClass) === SEVENTH)
    .map((note) =>
      expectationOfNote(
        heard,
        chord.id,
        note,
        {
          ground: { kind: "Tendency", rule: chordalSeventhFalls },
          groundId: chordalSeventhFalls.id,
          steps: [
            { letters: -1, semitones: -1 },
            { letters: -1, semitones: -2 },
          ],
          inWords: "down by step",
          verdictOn: unlessRepeated(note, seventhVerdict(chord, note)),
        },
        reaches,
      ),
    );
}

const FIFTH = 2;

/**
 * What the next note in the seventh's voice does with its expectation. The seventh of V⁴₃ may rise by step as the chord moves to I⁶,
 * the one common exception both books give (Kostka, Payne & Almén, pp. 231, 235; Burstein & Straus, pp. 204, 208), which releases it.
 */
function seventhVerdict(
  chord: ChordHypothesis,
  note: ObservedNote,
): (nextMidi: number) => Verdict {
  const mayRise =
    chord.chord.quality === "DominantSeventh" &&
    memberInBassAt(chord, note.eventIndex) === FIFTH;
  const { isMetBy } = seventhExpectation(note.midi);
  return (next) =>
    mayRise && isStep(note.midi, next) && next > note.midi
      ? undefined
      : isMetBy(next);
}

/** The verdict, except that the same note struck again releases the expectation, since the repetition raises it anew. */
export function unlessRepeated(
  note: ObservedNote,
  verdictOn: (nextMidi: number) => Verdict,
): (nextMidi: number) => Verdict {
  return (next) => (next === note.midi ? undefined : verdictOn(next));
}

/** Whether the note is the highest or the lowest heard where it begins. */
export function isInOuterVoice(heard: Heard, note: ObservedNote): boolean {
  return (
    topAt(heard, note.eventIndex)?.id === note.id ||
    bassAt(heard, note.eventIndex)?.id === note.id
  );
}

/** The notes heard as members of the chord. */
export function membersOf(
  heard: Heard,
  chord: ChordHypothesis,
): readonly ObservedNote[] {
  return chord.memberIds.flatMap((id) => noteOf(heard, id) ?? []);
}

/**
 * The notes that begin within the key's span and within the hindsight. An expectation about a note struck before the hindsight
 * stays as it stood, as a settled hypothesis does.
 */
export function notesWithinHindsight(
  heard: Heard,
  key: KeyHypothesis,
): readonly ObservedNote[] {
  return notesStruckBetween(
    heard,
    Math.max(key.start, hindsightStart(heard)),
    key.end ?? heard.eventIndex + 1,
  );
}

/** The notes that begin within the hypothesis's span. */
export function notesWithin(
  heard: Heard,
  hypothesis: Hypothesis,
): readonly ObservedNote[] {
  return notesStruckBetween(
    heard,
    hypothesis.start,
    hypothesis.end ?? heard.eventIndex + 1,
  );
}

function isWithin(hypothesis: Hypothesis, event: number): boolean {
  return (
    hypothesis.start <= event &&
    (hypothesis.end === undefined || event < hypothesis.end)
  );
}
