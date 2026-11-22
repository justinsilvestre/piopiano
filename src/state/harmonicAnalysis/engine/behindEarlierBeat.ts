/**
 * The earlier beginning: the chord the ranking prefers, heard as well from an earlier beat start up to one measure before the event where it opened,
 * offered behind it (see `chordsBehind.ts`), where the meter accents that beat more strongly than the opening,
 * every note sounding from that beat up to the opening is a member of the chord, and some note sounds throughout.
 * Chord spans are preferred to begin on strong beats, which places changes of chord on the meter (Temperley, *Cognition*, p. 151),
 * and a change of chord costs less the stronger the beat it falls on (p. 157),
 * so the chord may be heard from a stronger beat over notes it shares with the chord before, ahead of the notes that tell it apart.
 * Of the beats that qualify, the chord is offered from the one the meter accents most strongly, as p. 157 prefers, and of those equally strong, the earliest.
 * A chord heard from before a rest would rest on no notes there, so none reaches back over one.
 * Reaching back one measure at most is a choice of the analysis. The chord offered ends where the chord it is offered behind ends.
 */
import type { BehindRule } from "#state/harmonicAnalysis/engine/chordsBehind.ts";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type {
  ObservedEvent,
  ObservedNote,
} from "#state/harmonicAnalysis/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  type Chord,
  spelledMembers,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

export const behindEarlierBeat: BehindRule = {
  name: "earlierBeat",
  offerOf: (heard, leader) => {
    const start = earlierBeginningOf(heard, leader);
    if (start === undefined) return undefined;
    return {
      chord: leader.chord,
      start,
      reason: {
        condition:
          "Every note heard from this stronger beat up to where the chord was heard to begin is one of its members.",
        isMet: true,
        noteIds: membersAmong(
          leader.chord,
          soundingBetween(heard, start, leader.start),
        ).map((note) => note.id),
      },
    };
  },
  endOf: () => undefined,
};

/** The beat the chord is heard from before where it opened, if one qualifies: the one the meter accents most strongly, and of those, the earliest. */
function earlierBeginningOf(
  heard: Heard,
  { chord, start }: ChordHypothesis,
): number | undefined {
  let found: number | undefined;
  for (const beat of earlierBeatStarts(heard, start)) {
    const between = soundingBetween(heard, beat, start);
    if (
      !isSoundingThroughout(heard, beat, start) ||
      membersAmong(chord, between).length < between.length
    )
      break;
    if (
      weightOf(heard, beat) > weightOf(heard, start) &&
      (found === undefined || weightOf(heard, beat) >= weightOf(heard, found))
    )
      found = beat;
  }
  return found;
}

function weightOf(heard: Heard, event: number): number {
  return heard.events[event]?.metricWeight ?? 0;
}

/** The events before the given one that begin a beat, less than one measure before it, latest first. */
function earlierBeatStarts(heard: Heard, event: number): readonly number[] {
  const at = heard.events[event];
  if (at === undefined) return [];
  const earliest = at.onset - at.measureLength + TOLERANCE;
  const isBeatStart = ({ onset, measureStart, beatLength }: ObservedEvent) => {
    const beats = (onset - measureStart) / beatLength;
    return Math.abs(beats - Math.round(beats)) * beatLength < TOLERANCE;
  };
  const found: number[] = [];
  for (let index = event - 1; index >= 0; index--) {
    const each = heard.events[index];
    if (each === undefined || each.onset < earliest) break;
    if (isBeatStart(each)) found.push(index);
  }
  return found;
}

/**
 * Whether some note sounds at every moment from the first event up to the second.
 * Events are the moments where notes begin, so a rest between them is a stretch where every note sounding at one event has ended before the next.
 */
function isSoundingThroughout(
  heard: Heard,
  from: number,
  until: number,
): boolean {
  for (let event = from; event < until; event++) {
    const next = heard.events[event + 1]?.onset ?? heard.time;
    const lastEnd = Math.max(
      Number.NEGATIVE_INFINITY,
      ...soundingAt(heard, event).map((note) => note.end),
    );
    if (lastEnd < next - TOLERANCE) return false;
  }
  return true;
}

/** The notes sounding from the first event up to the second, not including the notes struck there. */
export function soundingBetween(
  heard: Heard,
  from: number,
  until: number,
): readonly ObservedNote[] {
  const onset = heard.events[from]?.onset ?? heard.time;
  return heard.notes.filter(
    (note) =>
      note.eventIndex < until &&
      (note.eventIndex >= from || note.end > onset + TOLERANCE),
  );
}

export function membersAmong(
  chord: Chord,
  notes: readonly ObservedNote[],
): readonly ObservedNote[] {
  const members = spelledMembers(chord).map(nameOf);
  return notes.filter((note) => members.includes(nameOf(note.spelling)));
}
