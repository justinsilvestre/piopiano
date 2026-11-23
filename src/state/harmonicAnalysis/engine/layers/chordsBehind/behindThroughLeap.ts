/**
 * The old chord kept through a note leapt to: where a chord's span ends at a note its line reaches by leap, outside the chord,
 * whose voice moves on by step to a member of the chord no more than a beat after it, the chord is offered behind the chord the ranking prefers over the notes that follow (see `chordsBehind.ts`).
 * Such a note is an appoggiatura: approached by leap and left by step, accented or not (Kostka, Payne & Almén, pp. 205–206).
 * Temperley's ornamental dissonance rule prefers a note outside the chord that is closely followed by a note a step away, which takes in appoggiaturas (*Cognition*, p. 153).
 * Its voice is read as a reduction of an arpeggiated texture reads it, where one line sounds the notes of several voices in turn (Kostka, Payne & Almén, pp. 115–116; Burstein & Straus, p. 125):
 * where the line leaps away from the note, it goes on in the next note of the line in its register (see `impliedVoice.ts`).
 * Kostka, Payne & Almén's appoggiaturas mostly resolve within a beat, though some last longer (p. 206); waiting no more than a beat for the step is a choice of the analysis.
 * Every note struck with it outside the chord must be such a note too.
 * The chord offered begins at the note leapt to, over a stretch the best path leaves without a chord, or within the span of the chord it prefers there,
 * and goes on behind the chords preferred next up to the first later beat that strikes a note outside it, as a lone line's implied harmony does (see `behindLoneLine.ts`).
 * Ending there is a choice of the analysis.
 */

import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import {
  firstBeatOutside,
  membersWithin,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/leaderBeats.ts";
import { delayingResolutionOf } from "#state/harmonicAnalysis/engine/layers/embellishments/accentedDissonance.ts";
import {
  type Heard,
  noteOf,
  previousInLine,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  isStep,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

export const behindThroughLeap: BehindRule = {
  name: "oldChordThroughLeap",
  offerOf: (heard, leader, _key, before, chordAt) => {
    const old = before ?? chordBeforeGap(leader, chordAt);
    if (
      old?.end === undefined ||
      pitchClassOf(old.chord.root) === pitchClassOf(leader.chord.root) ||
      !isWhereLeaderGoesOn(leader, old.end, chordAt)
    )
      return undefined;
    const kept = keptThroughLeap(heard, old.chord, old.end);
    if (kept === undefined) return undefined;
    return {
      chord: old.chord,
      start: old.end,
      reason: {
        condition:
          "The chord ends at a note leapt to, outside it, that moves on by step to one of its notes no more than a beat later.",
        isMet: true,
        noteIds: kept,
      },
    };
  },
  endsOnItsOwn: true,
  endOf: (heard, _leader, chord, start) =>
    firstBeatOutside(heard, chord, start),
  membersOf: (heard, companion, end) =>
    membersWithin(heard, companion.chord, { start: companion.start, end }),
};

/** The chord the best path takes before the stretch without a chord that ends where the leader begins, if there is such a stretch. */
function chordBeforeGap(
  leader: ChordHypothesis,
  chordAt: (event: number) => ChordHypothesis | undefined,
): ChordHypothesis | undefined {
  let event = leader.start - 1;
  if (event < 0 || chordAt(event) !== undefined) return undefined;
  while (event > 0 && chordAt(event) === undefined) event--;
  return chordAt(event);
}

/** Whether the event given lies in a stretch the best path leaves without a chord up to the leader's start, or within the leader's span. */
function isWhereLeaderGoesOn(
  leader: ChordHypothesis,
  event: number,
  chordAt: (event: number) => ChordHypothesis | undefined,
): boolean {
  if (event >= leader.start)
    return leader.end === undefined || event < leader.end;
  for (let each = event; each < leader.start; each++)
    if (chordAt(each) !== undefined) return false;
  return true;
}

/**
 * The notes struck at the event given outside the chord, where there are some, each reached by leap and moving on by step in its voice to a member no more than a beat after it,
 * and no later beat before the last of those steps strikes a note outside the chord.
 */
function keptThroughLeap(
  heard: Heard,
  chord: Chord,
  event: number,
): readonly number[] | undefined {
  const at = heard.events[event];
  if (at === undefined) return undefined;
  const foreign = at.struckIds.flatMap((id) => {
    const note = noteOf(heard, id);
    return note === undefined || isMember(chord, note) ? [] : [note];
  });
  const until = lastEventWithinABeat(heard, event);
  const steps = foreign.map((note) =>
    isReachedByLeap(heard, note)
      ? stepInVoice(heard, note, chord, until)
      : undefined,
  );
  if (foreign.length === 0 || steps.some((step) => step === undefined))
    return undefined;
  const last = Math.max(...steps.map((step) => step ?? event));
  const outside = firstBeatOutside(heard, chord, event);
  if (outside !== undefined && outside <= last) return undefined;
  return foreign.map((note) => note.id);
}

/** The event at which the note's voice moves on by step to a member of the chord, at or before the event given. */
function stepInVoice(
  heard: Heard,
  note: ObservedNote,
  chord: Chord,
  until: number,
): number | undefined {
  const next = delayingResolutionOf(heard, note, until);
  return next !== undefined && isMember(chord, next)
    ? next.eventIndex
    : undefined;
}

/** The last event heard that begins no more than a beat after the event given. */
function lastEventWithinABeat(heard: Heard, event: number): number {
  const at = heard.events[event];
  if (at === undefined) return event;
  const beatEnd = at.onset + at.beatLength + TOLERANCE;
  let last = event;
  while (
    last + 1 <= heard.eventIndex &&
    (heard.events[last + 1]?.onset ?? Number.POSITIVE_INFINITY) < beatEnd
  )
    last++;
  return last;
}

function isReachedByLeap(heard: Heard, note: ObservedNote): boolean {
  const before = previousInLine(heard, note);
  return (
    before !== undefined &&
    before.midi !== note.midi &&
    !isStep(before.midi, note.midi)
  );
}

function isMember(chord: Chord, note: ObservedNote): boolean {
  return pitchClassesOf(chord).includes(note.pitchClass);
}
