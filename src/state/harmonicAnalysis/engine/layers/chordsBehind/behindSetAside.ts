/**
 * A chord the ranking sets aside, kept offered behind the chord it prefers over the same notes (see `chordsBehind.ts`):
 * where two or more members of the set-aside chord heard within the preferred chord's span are members of both chords,
 * the notes heard tell the set-aside chord from the others on its root (see `heardAsEither.ts`), and the bass is one of its members wherever it is one of the preferred chord's,
 * the set-aside chord is offered behind the preferred one over the span the two share.
 * Such notes fit both chords. The compatibility rule alone gives no clear preference between the two roots of two such notes, as for F♯–A (Temperley, *Cognition*, p. 150).
 * vii° and V share the dominant function, so that moving from one to the other is not a progression (Kostka, Payne & Almén, pp. 101–102),
 * and where an inverted triad without its root and the triad on its bass share a function, either analysis is correct (p. 122).
 * In a passage of passing and neighbour chords one may label every chord or only the harmony underneath (Burstein & Straus, p. 331),
 * and how to hear sonorities that are subsets, supersets or intersections of each other, as V, V⁷ and vii° are, is one of the questions on which analysts differ (Schultz et al. 2018, p. 67).
 * The chord offered stops holding where the set-aside chord's own span ends, and gives way where the set-aside chord is offered again on its own,
 * and is one chord offered with any other rule that offers it from the same start (see `chordsBehind.ts`).
 * A set-aside chord that holds every member of the chord preferred, such as a seventh chord over the triad above its root, also stops holding
 * where its members outside the chord preferred stop sounding: the notes left are then all members of one triad, which is named as that triad (Kostka, Payne & Almén, pp. 49–50),
 * and a seventh chord that leaves out its root loses the sound of a seventh chord (p. 224).
 */

import {
  type ChordHypothesis,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type {
  BehindRule,
  Offer,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import { isHeardAsEither } from "#state/harmonicAnalysis/engine/layers/chordsBehind/heardAsEither.ts";
import {
  chordsMeeting,
  type RivalsOf,
  rivalsFinder,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/setAsideRivals.ts";
import {
  type Heard,
  lastEventHeard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { soundingBetween } from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { isOutranked } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import {
  type Chord,
  chordId,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** The rule over the hypotheses as they stand after the chords are ranked at the latest event, settled ones included. */
export function behindSetAside(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rivalsOf: RivalsOf = rivalsFinder(hypotheses),
): BehindRule {
  return setAsideRule(hypotheses, rivalsOf, {
    name: "setAside",
    isHeard: isHeardAsEither,
    condition:
      "Two or more notes of this chord heard with the chord preferred are notes of both, the notes heard tell this chord from the others on its root, and the bass is one of its notes wherever it is one of the chord preferred.",
  });
}

/** How a rule keeping set-aside chords behind the leader tells which of them the notes heard over the span they share fit, by name, with the condition it states. */
export type SetAsideFit = Readonly<{
  name: string;
  isHeard: (
    notes: readonly ObservedNote[],
    chord: Chord,
    leader: Chord,
  ) => boolean;
  condition: string;
}>;

/**
 * A rule offering behind the leader the set-aside chords that the notes heard over the span they share fit, as the fit given tells,
 * among the chords beside the leader that the finder given works out.
 */
export function setAsideRule(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rivalsOf: RivalsOf,
  fit: SetAsideFit,
): BehindRule {
  return {
    name: fit.name,
    othersRead: rivalsOf,
    offerOf: (heard, leader) =>
      offersBeside(heard, leader, rivalsOf(heard, leader), fit),
    endOf: (heard, leader, chord, start) =>
      earlierEnd(
        endOfSetAside(hypotheses, chord, start),
        endOfOwnMembers(heard, leader.chord, chord, start),
      ),
  };
}

/** The set-aside chords among those beside the leader that the notes heard within the leader's span fit, as the fit given tells, one for each chord, the earliest first. */
function offersBeside(
  heard: Heard,
  leader: ChordHypothesis,
  chords: readonly ChordHypothesis[],
  fit: SetAsideFit,
): readonly Offer[] {
  const offers = new Map<string, Offer>();
  for (const each of chords.filter(isOutranked)) {
    const start = Math.max(each.start, leader.start);
    const end = earlierEnd(each.end, leader.end);
    const id = chordId(each.chord);
    if (
      (end !== undefined && end <= start) ||
      id === chordId(leader.chord) ||
      offers.has(id) ||
      isOfferedOnItsOwn(chords, each.chord, start)
    )
      continue;
    const notes = notesWithin(heard, start, end);
    if (
      !fit.isHeard(notes, each.chord, leader.chord) ||
      !isOverItsBass(heard, leader, each.chord, start)
    )
      continue;
    offers.set(id, {
      chord: each.chord,
      ...(start === leader.start ? {} : { start }),
      reason: {
        condition: fit.condition,
        isMet: true,
        noteIds: membersOf(each.chord, notes).map((note) => note.id),
      },
    });
  }
  return [...offers.values()];
}

/**
 * Whether the chord offered keeps the leader's bass at the event among its members, wherever the leader does, so that it explains the bass as well as the leader.
 * The incomplete triads that are heard as chords keep their bass among their members (Kostka, Payne & Almén, pp. 121–122).
 */
function isOverItsBass(
  heard: Heard,
  leader: ChordHypothesis,
  chord: Chord,
  event: number,
): boolean {
  const noteId = leader.basses
    .filter((each) => each.from <= event)
    .at(-1)?.noteId;
  const note = noteId === undefined ? undefined : noteOf(heard, noteId);
  return (
    note === undefined ||
    !pitchClassesOf(leader.chord).includes(note.pitchClass) ||
    pitchClassesOf(chord).includes(note.pitchClass)
  );
}

/** Whether a live chord of its own, not offered behind another, holds the chord at the event. */
export function isOfferedOnItsOwn(
  chords: readonly ChordHypothesis[],
  chord: Chord,
  event: number,
): boolean {
  return chords.some(
    (each) =>
      isLive(each) &&
      chordId(each.chord) === chordId(chord) &&
      each.start <= event &&
      (each.end === undefined || event < each.end),
  );
}

export function membersOf(
  chord: Chord,
  notes: readonly ObservedNote[],
): readonly ObservedNote[] {
  const members = pitchClassesOf(chord);
  return notes.filter((note) => members.includes(note.pitchClass));
}

/** The notes sounding from the event given up to the end given, held into it or struck after it, so far. */
export function notesWithin(
  heard: Heard,
  start: number,
  end: number | undefined,
): readonly ObservedNote[] {
  return soundingBetween(heard, start, end ?? Number.POSITIVE_INFINITY);
}

/**
 * Where the chord offered stops holding: where the set-aside chord sounding at its start ends, if it has;
 * at once where that chord is offered again on its own, or is no longer set aside.
 */
export function endOfSetAside(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  chord: Chord,
  start: number,
): number | undefined {
  const chords = chordsMeeting(hypotheses, start, start);
  const setAside = chords.find(
    (each) =>
      isOutranked(each) &&
      chordId(each.chord) === chordId(chord) &&
      (each.end === undefined || start < each.end),
  );
  return isOfferedOnItsOwn(chords, chord, start) || setAside === undefined
    ? start
    : setAside.end;
}

/**
 * Where a chord holding every member of the leader's chord first sounds none of its own members outside it, after one of them has sounded from the start given, as heard so far.
 * Any other chord has no such end.
 */
function endOfOwnMembers(
  heard: Heard,
  leader: Chord,
  chord: Chord,
  start: number,
): number | undefined {
  const leaders = pitchClassesOf(leader);
  const own = pitchClassesOf(chord).filter((each) => !leaders.includes(each));
  if (!leaders.every((each) => pitchClassesOf(chord).includes(each)))
    return undefined;
  let hasSounded = false;
  for (let event = start; event <= lastEventHeard(heard); event++) {
    const isSounding = soundingBetween(heard, event, event + 1).some((note) =>
      own.includes(note.pitchClass),
    );
    if (hasSounded && !isSounding) return event;
    hasSounded ||= isSounding;
  }
  return undefined;
}

function earlierEnd(
  first: number | undefined,
  second: number | undefined,
): number | undefined {
  if (first === undefined) return second;
  return second === undefined ? first : Math.min(first, second);
}
