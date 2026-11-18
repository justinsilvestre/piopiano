/**
 * What each chord, key, and phrase hypothesis costs a path through the music. Chords and keys follow the preference rules of Temperley's
 * The Cognition of Basic Musical Structures (2001): chapter 6 for harmony and chapter 7 for key.
 * Phrases follow two general rules of the catalog's sources: phrases are typically four or eight measures long (Burstein & Straus, p. 488),
 * and the goal of a cadence usually falls on a stronger beat than the chord before it (Kostka, Payne & Almén, p. 149).
 * A phrase also costs more where it holds another cadence, or begins again as it began right after one, as the second phrase of a parallel period would.
 * A phrase accounts for the music up to its goal, and for the rest of its goal's chord where the next phrase follows straight on.
 * Otherwise each event after the goal costs a path as an event outside any phrase does,
 * so that between cadences every path's cost grows alike and the phrases rank as they did when the last cadence was heard.
 * The numbers are a measure for comparing rival hypotheses, never shown to the user.
 */
import { struckAt } from "#state/harmonicAnalysis/engine/chordJudge.ts";
import type {
  ChordHypothesis,
  KeyHypothesis,
  PhraseHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type KeyEvidence,
  noKeyEvidence,
} from "#state/harmonicAnalysis/engine/keyEvidence.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/pathStage.ts";
import {
  phraseConditions,
  typicalityCost,
} from "#state/harmonicAnalysis/engine/phraseHypotheses.ts";
import {
  measuresUpTo,
  underWayCostBetween,
} from "#state/harmonicAnalysis/engine/underWayCosts.ts";
import {
  type Heard,
  heardLength,
  nextInLine,
  previousInLine,
} from "#state/harmonicAnalysis/observations/heard.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/observations/metricWeight.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  modulo,
  pitchClassOf,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import { phraseBegun } from "#state/harmonicAnalysis/patterns/cadence.ts";
import { memberIndexOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  leadingToneExpectation,
  leadingToneOf,
  seventhExpectation,
  type Tendency,
} from "#state/harmonicAnalysis/patterns/tendency.ts";

/** The metric weight of a downbeat, the strongest a moment can have. */
const STRONGEST = 5;

/** Changing chord costs this much, and more the weaker the beat it changes on (Temperley's strong beat rule). */
export const CHORD_CHANGE = 1;
const PER_WEAKER_LEVEL = 1;

/**
 * What a beat of a note costs a chord it belongs to, by its place in the chord from the root up (Temperley's compatibility rule):
 * the root suits a chord best, then the fifth, the third, the seventh, and the ninth.
 */
const MEMBER_COSTS = [0, 1, 0.5, 2, 2.5] as const;
const SEVENTH = 3;

/** A beat of a note outside the chord costs this much, and more the stronger the beat it falls on (Temperley's ornamental dissonance rule). */
const DECORATION = 1;

/**
 * A tendency tone that does not go where it tends to costs the hypothesis that gives it the tendency this much.
 * A chord's seventh almost always falls (Kostka, Payne & Almén, p. 237), so a seventh that does not suggests that the note was no seventh.
 * The leading tone's tendency is strong too (p. 67), but inner voices often leave it.
 */
const UNMET_SEVENTH = 3;

/**
 * A note struck as the chord begins and confirmed as an embellishing tone of it, such as an appoggiatura, costs this share of what another note outside it would.
 * Accented embellishing tones are the ones most easily heard as chord members instead; the step that resolves them is what tells them apart
 * (after Temperley's ornamental dissonance rule). Notes later in the span get no such share, so that a long chord decorated by passing tones stays costly.
 */
const CONFIRMED_DECORATION = 0.5;
const UNMET_LEADING_TONE = 1;

/** A note no chord hypothesis accounts for costs more than any decoration. */
const UNEXPLAINED_NOTE = DECORATION + STRONGEST + 1;

/** The shortest a note counts for, in beats, so that a note just struck has a say before its length is known. */
const SHORTEST = 0.25;

/** Changing key costs this much (Temperley's modulation rule). */
const MODULATION = 6;

/**
 * A change of key that no cadence has confirmed yet costs this much more, since it may be heard as a tonicization instead
 * (Burstein & Straus, p. 374; Kostka, Payne & Almén, p. 299).
 */
const UNCONFIRMED_MODULATION = 3;

/**
 * A change of key that begins within a phrase whose cadence is in another key costs this much more:
 * a few chords of a new key in mid-phrase are a tonicization (Burstein & Straus, p. 374).
 */
const CHANGE_WITHIN_PHRASE = 3;

/** Each sign of a modulation heard for a change of key takes this much off what it costs while unconfirmed (see `keyEvidence.ts`). */
const MODULATION_CUE = 1;

/**
 * A key of the opening costs this much where the passage's first chord is not its tonic triad,
 * since phrases most often begin with a root-position tonic (Burstein & Straus, p. 122).
 */
const OPENING_OFF_TONIC = 2;

/** A phrase costs this much when another cadence ends inside it, so that it falls short of its definition. */
const CADENCE_INSIDE = 2;

/**
 * A phrase costs this much more when it begins again as it began right after a cadence inside it.
 * That return is the first clue Kostka, Payne & Almén give for where the second phrase of a period begins (p. 164),
 * so it weighs more than the cadence inside alone.
 */
const RETURN_INSIDE = 3;

/**
 * A phrase costs this much when the music at its goal begins again as the phrase began. That return points to a new phrase
 * begun after the one before has ended, as in a parallel period (Kostka, Payne & Almén, p. 164); only sometimes does the last note of a phrase begin the next (p. 152).
 */
const RETURN_AT_GOAL = 1.5;

/** A phrase costs this much when the melody does not pause where it ends (Temperley's gap rule for phrases, chapter 3). */
const NO_PAUSE = 1;

/**
 * A phrase under way costs this much for each measure it lasts, so that a phrase heard to its cadence accounts for the music better,
 * and less than a phrase that falls a measure short of typical, so that the music is heard going on rather than ending early.
 */
const UNDER_WAY_PER_MEASURE = 0.2;

/** An event that no phrase accounts for costs this much, so that a phrase is worth taking up for the music it accounts for. */
const PHRASELESS = 0.1;

/**
 * Temperley's key profiles: how typical each scale degree is in a key, by semitones above the tonic.
 * A note costs a key as much as it falls short of the tonic's value.
 */
const PROFILES = {
  Major: [5, 2, 3.5, 2, 4.5, 4, 2, 4.5, 2, 3.5, 1.5, 4],
  Minor: [5, 2, 3.5, 4.5, 2, 4, 2, 4.5, 3.5, 2, 1.5, 4],
} as const;

/** A chord hypothesis as a path takes it in. */
export function chordStage(
  heard: Heard,
  chord: ChordHypothesis,
  decorationIds: ReadonlySet<number>,
): Stage {
  const costOf = (note: ObservedNote) => {
    const member = memberIndexOf(chord.chord, note.pitchClass);
    if (member === undefined)
      return (
        (DECORATION + weightAt(heard, note.eventIndex)) *
        beatsOf(heard, note) *
        (note.eventIndex === chord.start && decorationIds.has(note.id)
          ? CONFIRMED_DECORATION
          : 1)
      );
    const unmet =
      member === SEVENTH && isUnmet(heard, note, seventhExpectation(note.midi))
        ? UNMET_SEVENTH
        : 0;
    return (MEMBER_COSTS[member] ?? DECORATION) * beatsOf(heard, note) + unmet;
  };
  return {
    id: chord.id,
    start: chord.start,
    end: chord.end,
    isLeftAnywhere: false,
    costAt: (event) => sumOver(struckAt(heard, event), costOf),
    entryCost:
      CHORD_CHANGE +
      (STRONGEST - weightAt(heard, chord.start)) * PER_WEAKER_LEVEL,
  };
}

/**
 * What an event with notes costs a path that gives it no chord: more than taking up a new chord there would,
 * on the weakest beat, so that a path never leaves notes unexplained to save a chord change.
 */
export function chordlessCostAt(heard: Heard, event: number): number {
  const notes = struckAt(heard, event);
  if (notes.length === 0) return 0;
  const dearestChange = CHORD_CHANGE + STRONGEST * PER_WEAKER_LEVEL;
  return (
    dearestChange +
    sumOver(notes, (note) => UNEXPLAINED_NOTE * beatsOf(heard, note))
  );
}

/** What an event costs a path that gives it no key: as much as if every note were the least typical of its key. */
export function keylessCostAt(heard: Heard, event: number): number {
  return sumOver(struckAt(heard, event), (note) => 5 * beatsOf(heard, note));
}

/**
 * A key hypothesis as a path takes it in. It costs by its notes and by the place its chords have in it.
 * A key of the opening costs nothing to take up, unless the passage begins on another chord than its tonic.
 * A key taken up later costs a change of key, and more until a cadence confirms it, less each sign of a modulation heard for it.
 * Passing to it from a hypothesis of the same key is no change of key, and costs nothing.
 */
export function keyStage(
  heard: Heard,
  key: KeyHypothesis,
  evidence: KeyEvidence = noKeyEvidence,
): Stage {
  const unconfirmed =
    key.confirmedBy === undefined
      ? Math.max(
          0,
          UNCONFIRMED_MODULATION -
            evidence.cuesFor(key).length * MODULATION_CUE,
        )
      : 0;
  const entryCost =
    key.start === 0
      ? evidence.opensOffTonic(key)
        ? OPENING_OFF_TONIC
        : 0
      : MODULATION +
        unconfirmed +
        (evidence.beginsWithinPhraseOfAnotherKey(key)
          ? CHANGE_WITHIN_PHRASE
          : 0);
  return {
    id: key.id,
    start: key.start,
    end: key.end,
    isLeftAnywhere: true,
    costAt: (event) =>
      sumOver(
        struckAt(heard, event),
        (note) =>
          profileShortfall(key.key, note.pitchClass) * beatsOf(heard, note) +
          (isUnmetLeadingTone(heard, key.key, note) ? UNMET_LEADING_TONE : 0),
      ) + evidence.chordCostAt(key, event),
    entryCost,
    linkCostAfter: (previousId) =>
      evidence.continues(previousId, key) ? -entryCost : 0,
  };
}

function profileShortfall(key: Key, pitchClass: number): number {
  const degree = modulo(pitchClass - pitchClassOf(key.tonic), 12);
  return 5 - (PROFILES[key.mode][degree] ?? 0);
}

/** Whether the note in the key's leading tone has been followed in its line by anything but the tonic it tends to. */
function isUnmetLeadingTone(
  heard: Heard,
  key: Key,
  note: ObservedNote,
): boolean {
  if (note.pitchClass !== leadingToneOf(key)) return false;
  const before = previousInLine(heard, note);
  const expectation = leadingToneExpectation(key, {
    before: before?.midi,
    note: note.midi,
  });
  return expectation !== undefined && isUnmet(heard, note, expectation);
}

/** Whether the note has been followed in its line by a note that does not meet what it leads a listener to expect. */
function isUnmet(
  heard: Heard,
  note: ObservedNote,
  expectation: Tendency<number>,
): boolean {
  const after = nextInLine(heard, note);
  return after !== undefined && expectation.isMetBy(after.midi) === false;
}

/** How long the note has sounded so far, in beats. */
function beatsOf(heard: Heard, note: ObservedNote): number {
  const event = heard.events[note.eventIndex];
  const beat = event === undefined ? 1 / 4 : beatLengthOf(event.timeSignature);
  return Math.max(SHORTEST, heardLength(heard, note) / beat);
}

function sumOver<T>(items: readonly T[], costOf: (item: T) => number): number {
  return items.reduce((sum, item) => sum + costOf(item), 0);
}

function weightAt(heard: Heard, event: number): number {
  return heard.events[event]?.metricWeight ?? STRONGEST;
}

/**
 * A phrase hypothesis as a path takes it in. What the phrase itself costs, it costs as it begins.
 * While its goal's chord still sounds, the music after its goal costs as a phrase under way does, so that the two rank as they did when the goal arrived.
 * Where the chord has ended and the path goes on to no other phrase, the events after the goal cost all at once as events outside any phrase do.
 */
export function phraseStage(heard: Heard, phrase: PhraseHypothesis): Stage {
  if (phrase.pattern === phraseBegun) return underWayStage(heard, phrase);
  return {
    id: phrase.id,
    start: phrase.start,
    end: phrase.end,
    isLeftAnywhere: false,
    costAt: (event) =>
      phrase.end === undefined && event > phrase.goal
        ? measuresUpTo(heard, event) * UNDER_WAY_PER_MEASURE
        : 0,
    costBefore: (event) =>
      phrase.end === undefined
        ? underWayCostBetween(
            heard,
            Math.max(phrase.goal, phrase.start - 1),
            event,
            UNDER_WAY_PER_MEASURE,
          )
        : 0,
    // The event at which the goal's chord ends is the first that the path gives no phrase, and costs it as such.
    gapCostAfter:
      phrase.end === undefined
        ? 0
        : Math.max(0, phrase.end - 1 - phrase.goal) * PHRASELESS,
    entryCost:
      typicalityCost(heard, phrase.start, phrase.goal) +
      (failsCondition(phrase, phraseConditions.noReturnAtGoal)
        ? RETURN_AT_GOAL
        : 0) +
      (failsCondition(phrase, phraseConditions.noCadenceInside)
        ? CADENCE_INSIDE
        : 0) +
      (failsCondition(phrase, phraseConditions.noReturnInside)
        ? RETURN_INSIDE
        : 0) +
      (failsCondition(phrase, phraseConditions.pause) ? NO_PAUSE : 0),
  };
}

/** A phrase under way as a path takes it in: it costs by how long it lasts, and for a cadence it is heard going on past. */
function underWayStage(heard: Heard, phrase: PhraseHypothesis): Stage {
  return {
    id: phrase.id,
    start: phrase.start,
    end: phrase.end,
    isLeftAnywhere: false,
    costAt: (event) =>
      event > phrase.start
        ? measuresUpTo(heard, event) * UNDER_WAY_PER_MEASURE
        : 0,
    costBefore: (event) =>
      underWayCostBetween(heard, phrase.start, event, UNDER_WAY_PER_MEASURE),
    entryCost:
      (failsCondition(phrase, phraseConditions.noCadenceYet)
        ? CADENCE_INSIDE
        : 0) +
      (failsCondition(phrase, phraseConditions.noReturnInside)
        ? RETURN_INSIDE
        : 0),
  };
}

function failsCondition(phrase: PhraseHypothesis, condition: string): boolean {
  return phrase.reasons.some(
    (each) =>
      each.condition === condition && !each.isMet && each.isPending !== true,
  );
}

/** What an event costs a path that gives it no phrase. */
export function phraselessCostAt(): number {
  return PHRASELESS;
}
