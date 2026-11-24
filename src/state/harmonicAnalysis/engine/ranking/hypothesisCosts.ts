/**
 * What each chord and phrase hypothesis costs a path through the music. Chords follow the preference rules of Temperley's
 * The Cognition of Basic Musical Structures (2001), chapter 6.
 * Phrases follow two general rules of the catalog's sources: the two phrases of a period or phrase pair are about four or eight measures each (Burstein & Straus, p. 488; the analysis applies this to every phrase),
 * and the goal of a cadence usually falls on a stronger beat than the chord before it (Kostka, Payne & Almén, p. 149).
 * A phrase under way that has gone on past eight measures pays for each measure more as a phrase that long does, since it will be at least that long when it ends.
 * A phrase ending only with a weaker cadence, of the kinds heard as interior goals, costs as much more as one holding a cadence inside it (Kostka, Payne & Almén, pp. 147–148).
 * A cadenced group costs as a phrase does, except that its goal is structural by definition, and that only a structural cadence inside it counts against it:
 * a cadence of limited scope ends a phrase within the group and does not close the group (Caplin, Cadence, pp. 36–37).
 * A phrase also costs more where it holds another cadence, or begins again as it began right after one, as the second phrase of a parallel period would.
 * A phrase accounts for the music up to its goal, and for the rest of its goal's chord where the next phrase follows straight on.
 * Otherwise each event after the goal costs a path as an event outside any phrase does,
 * so that between cadences every path's cost grows alike and the phrases rank as they did when the last cadence was heard.
 * The numbers are a measure for comparing rival hypotheses, never shown to the user.
 * A cited rule gives only which of two things costs more. How much more is a choice of the analysis, not from a source, and each cost says so where it is declared.
 */

import type {
  ChordHypothesis,
  GroupingHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { struckAt } from "#state/harmonicAnalysis/engine/layers/chords/chordJudge.ts";
import { standingDoubts } from "#state/harmonicAnalysis/engine/layers/chords/openingDoubts.ts";
import {
  isUnderWay,
  levelOf,
} from "#state/harmonicAnalysis/engine/layers/phrases/groupingLevels.ts";
import {
  overlengthCost,
  PER_MEASURE_FROM_TYPICAL,
  typicalityCost,
} from "#state/harmonicAnalysis/engine/layers/phrases/phraseHypotheses.ts";
import {
  measuresUpTo,
  underWayCostBetween,
} from "#state/harmonicAnalysis/engine/layers/phrases/underWayCosts.ts";
import {
  type Heard,
  heardLength,
  nextInLine,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/ranking/pathStage.ts";
import {
  cadencedGroup,
  isPostcadential,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  type Chord,
  entryOf,
  memberIndexOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  seventhExpectation,
  type Tendency,
} from "#state/harmonicAnalysis/patterns/tendency.ts";

/** The metric weight of a downbeat, the strongest a moment can have. */
const STRONGEST = 5;

/**
 * Changing chord costs this much, and more the weaker the beat it changes on, by the second amount for each level (Temperley's strong beat rule, p. 151).
 * The rule gives only the direction. Both sizes are a choice, not from the source.
 */
export const CHORD_CHANGE = 1;
const PER_WEAKER_LEVEL = 1;

/**
 * What a beat of a note costs a chord it belongs to, by its place in the chord from the root up (Temperley's compatibility rule):
 * the root suits a chord best, then the fifth, the third, the seventh, and the ninth.
 * Temperley gives that order and no values (p. 149), so the sizes are a choice, not from the source.
 */
const MEMBER_COSTS = [0, 1, 0.5, 2, 2.5] as const;
const SEVENTH = 3;
const MAJOR_SEVENTH = 11;

/** A beat of a note outside the chord costs this much, and more the stronger the beat it falls on (Temperley's ornamental dissonance rule, pp. 153–154). The size is a choice, not from the source. */
const DECORATION = 1;

/**
 * A seventh that does not fall costs the chord that makes it a seventh this much.
 * A chord's seventh almost always falls (Kostka, Payne & Almén, p. 254), so a seventh that does not suggests that the note was no seventh.
 * The size is a choice, not from the source.
 */
const UNMET_SEVENTH = 3;

/**
 * A note struck as the chord begins and confirmed as an embellishing tone of it, such as an appoggiatura, costs this share of what another note outside it would.
 * Accented embellishing tones are the ones most easily heard as chord members instead; the step that resolves them is what tells them apart
 * (after Temperley's ornamental dissonance rule). Notes later in the span get no such share, so that a long chord decorated by passing tones stays costly.
 * The share is a choice, not from the source.
 */
export const CONFIRMED_DECORATION = 0.5;

/** A note no chord hypothesis accounts for costs more than any decoration. Its size is a choice, not from the source. */
const UNEXPLAINED_NOTE = DECORATION + STRONGEST + 1;

/** The shortest a note counts for, in beats, so that a note just struck has a say before its length is known. The length is a choice, not from the source. */
const SHORTEST = 0.25;

/** A phrase costs this much when another cadence ends inside it, so that it falls short of its definition. Its size is a choice, not from the source. */
const CADENCE_INSIDE = 2;

/**
 * A phrase costs this much more when it begins again as it began right after a cadence inside it.
 * That return is the first clue Kostka, Payne & Almén give for where the second phrase of a period begins (p. 164),
 * so it weighs more than the cadence inside alone.
 * The size is a choice, not from the source; only that it is more than the cadence inside follows from the clue.
 */
const RETURN_INSIDE = 3;

/**
 * A phrase costs this much when the music at its goal begins again as the phrase began. That return points to a new phrase
 * begun after the one before has ended, as in a parallel period (Kostka, Payne & Almén, p. 164); only sometimes does the last note of a phrase begin the next (p. 152).
 * It is not charged where the goal arrives at a measure's downbeat or within the beat after it, where the next phrase may begin on the goal (`phraseStarts.ts`).
 * Its size is a choice, not from the source.
 */
const RETURN_AT_GOAL = 1.5;

/**
 * A phrase costs this much when it ends only with a cadence of the kinds heard as interior goals, such as an inverted imperfect authentic cadence
 * (Kostka, Payne & Almén, pp. 147–148). Such a goal is better heard inside a longer phrase, so ending there costs as much as holding a cadence inside does.
 * That it equals the cost of a cadence inside is a choice, not from the source.
 */
const INTERIOR_GOAL = CADENCE_INSIDE;

/** A phrase costs this much when the melody does not pause where it ends (Temperley's gap rule for phrases, chapter 3). Its size is a choice, not from the source. */
const NO_PAUSE = 1;

/**
 * A phrase under way costs this much for each measure it lasts, so that a phrase heard to its cadence accounts for the music better,
 * and less than a phrase that falls a measure short of typical, so that the music is heard going on rather than ending early.
 * Its size is a choice, not from the source.
 */
const UNDER_WAY_PER_MEASURE = 0.2;

/**
 * A postcadential unit, a closing section or a standing on the dominant, costs this much to take up, and nothing for its length:
 * a codetta may be anything from a single chord to a four-measure phrase (Caplin, Cadence, glossary, p. 584), and the ideas of a standing on the dominant
 * are comparable to codettas (p. 38), so no length is typical of either.
 * The size is a choice, not from the source. It is half of what a group costs for each measure it falls short of typical,
 * so that a restatement of the cadence a measure or more short of typical is heard as postcadential rather than as a group of its own,
 * while a group of typical length to the same cadence still costs less.
 */
export const POSTCADENTIAL_ENTRY = PER_MEASURE_FROM_TYPICAL / 2;

/** An event that no phrase accounts for costs this much, so that a phrase is worth taking up for the music it accounts for. Its size is a choice, not from the source. */
const PHRASELESS = 0.1;

/** A chord hypothesis as a path takes it in. Its standing doubts (see `openingDoubts.ts`) cost it where it begins. */
export function chordStage(
  heard: Heard,
  chord: ChordHypothesis,
  decorationIds: ReadonlySet<number>,
): Stage {
  const costOf = (note: ObservedNote) =>
    noteCostOf(heard, chord.chord, note) *
    (note.eventIndex === chord.start &&
    decorationIds.has(note.id) &&
    memberIndexOf(chord.chord, note.pitchClass) === undefined
      ? CONFIRMED_DECORATION
      : 1);
  const doubts = doubtCostOf(heard, chord);
  return {
    id: chord.id,
    start: chord.start,
    end: chord.end,
    isLeftAnywhere: false,
    costAt: (event) =>
      sumOver(struckAt(heard, event), costOf) +
      (event === chord.start ? doubts : 0),
    entryCost: changeCostAt(heard, chord.start),
  };
}

/** What a path pays to change chord at the event (Temperley's strong beat rule). */
export function changeCostAt(heard: Heard, event: number): number {
  return CHORD_CHANGE + (STRONGEST - weightAt(heard, event)) * PER_WEAKER_LEVEL;
}

/**
 * What a chord's standing doubts cost it (see `openingDoubts.ts`). Each costs as much as one more change of chord where the chord begins,
 * so that a reading going against a usual way of hearing a chord is taken only where it accounts for the notes better by that much,
 * as if the music had changed chord once more to give it. That one change is the price is a choice, not from a source.
 */
export function doubtCostOf(heard: Heard, chord: ChordHypothesis): number {
  return standingDoubts(heard, chord).length * changeCostAt(heard, chord.start);
}

/**
 * What a note costs a chord it sounds in, by its place in the chord (Temperley's compatibility rule) or, outside it, by the beat it falls on
 * (his ornamental dissonance rule), before any of it is confirmed as an embellishing tone.
 * A major seventh costs as a note outside the chord does, and a seventh of any kind costs more where it does not fall.
 */
export function noteCostOf(
  heard: Heard,
  chord: Chord,
  note: ObservedNote,
): number {
  const member = memberIndexOf(chord, note.pitchClass);
  if (member === undefined) return outsideCostOf(heard, note);
  const unmet =
    member === SEVENTH && isUnmet(heard, note, seventhExpectation(note.midi))
      ? UNMET_SEVENTH
      : 0;
  const cost = isMajorSeventh(chord, member)
    ? outsideCostOf(heard, note)
    : (MEMBER_COSTS[member] ?? DECORATION) * beatsOf(heard, note);
  return cost + unmet;
}

/** What a note outside the chord costs it, by the beat it falls on (Temperley's ornamental dissonance rule). */
function outsideCostOf(heard: Heard, note: ObservedNote): number {
  return (DECORATION + weightAt(heard, note.eventIndex)) * beatsOf(heard, note);
}

/**
 * Whether the member is a major seventh above the root. Temperley's compatibility rule lists no major seventh among the chord tones,
 * and counts any other relationship as ornamental (2001, p. 149; pp. 153–154), so a note a major seventh above the root counts as ornamental.
 */
function isMajorSeventh(chord: Chord, member: number): boolean {
  return (
    member === SEVENTH &&
    entryOf(chord.quality).members[member]?.semitones === MAJOR_SEVENTH
  );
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
 * A phrase or cadenced group hypothesis as a path takes it in. What the unit itself costs, it costs as it begins.
 * While its goal's chord still sounds, the music after its goal costs as a unit under way does, so that the two rank as they did when the goal arrived.
 * Where the chord has ended and the path goes on to no other unit, the events after the goal cost all at once as events outside any unit do.
 */
export function phraseStage(
  heard: Heard,
  phrase: GroupingHypothesis,
  cadenceIdsOf: (unitId: string) => readonly string[] = () => [],
): Stage {
  if (isUnderWay(phrase)) return underWayStage(heard, phrase);
  if (isPostcadential(phrase.pattern))
    return postcadentialStage(heard, phrase, cadenceIdsOf);
  const { conditions } = levelOf(phrase);
  const costIf = (condition: string | undefined, cost: number) =>
    condition !== undefined && failsCondition(phrase, condition) ? cost : 0;
  return {
    id: phrase.id,
    start: phrase.enteredAt ?? phrase.start,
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
    // The event at which the goal's chord ends is the first that the path gives no unit, and costs it as such.
    gapCostAfter:
      phrase.end === undefined
        ? 0
        : Math.max(0, phrase.end - 1 - phrase.goal) * PHRASELESS,
    entryCost:
      typicalityCost(heard, phrase.start, phrase.goal) +
      costIf(conditions.noReturnAtGoal, RETURN_AT_GOAL) +
      costIf(conditions.noCadenceInside, CADENCE_INSIDE) +
      costIf(conditions.noReturnInside, RETURN_INSIDE) +
      costIf(conditions.pause, NO_PAUSE) +
      costIf(conditions.structuralGoal, INTERIOR_GOAL),
  };
}

/**
 * A postcadential unit as a path takes it in: it costs only its entry, and a path may take it up only straight after a unit
 * ending with the cadence it follows, since postcadential music comes only after the end (Caplin, Cadence, pp. 38–39).
 * After its goal it costs as any unit does.
 */
function postcadentialStage(
  heard: Heard,
  section: GroupingHypothesis,
  cadenceIdsOf: (unitId: string) => readonly string[],
): Stage {
  const stage = phraseStage(heard, { ...section, pattern: cadencedGroup });
  return {
    ...stage,
    entryCost: POSTCADENTIAL_ENTRY,
    isTakenUpOnlyAfterAnother: true,
    linkCostAfter: (previousId) =>
      section.follows !== undefined &&
      cadenceIdsOf(previousId).includes(section.follows)
        ? 0
        : Number.POSITIVE_INFINITY,
  };
}

/**
 * A unit under way as a path takes it in: it costs by how long it lasts, for a cadence it is heard going on past,
 * and, once it has gone on past eight measures, for each measure more as a unit of that length costs for it.
 */
function underWayStage(heard: Heard, phrase: GroupingHypothesis): Stage {
  const { conditions } = levelOf(phrase);
  const overlength = (event: number) =>
    overlengthCost(heard, phrase.start, event);
  return {
    id: phrase.id,
    start: phrase.start,
    end: phrase.end,
    isLeftAnywhere: false,
    costAt: (event) =>
      event > phrase.start
        ? measuresUpTo(heard, event) * UNDER_WAY_PER_MEASURE +
          overlength(event) -
          overlength(event - 1)
        : 0,
    costBefore: (event) =>
      underWayCostBetween(heard, phrase.start, event, UNDER_WAY_PER_MEASURE) +
      overlength(Math.max(phrase.start, event - 1)),
    entryCost:
      (failsCondition(phrase, conditions.noCadenceYet) ? CADENCE_INSIDE : 0) +
      (failsCondition(phrase, conditions.noReturnInside) ? RETURN_INSIDE : 0),
  };
}

function failsCondition(
  phrase: GroupingHypothesis,
  condition: string,
): boolean {
  return phrase.reasons.some(
    (each) =>
      each.condition === condition && !each.isMet && each.isPending !== true,
  );
}

/** What an event costs a path that gives it no phrase. */
export function phraselessCostAt(): number {
  return PHRASELESS;
}
