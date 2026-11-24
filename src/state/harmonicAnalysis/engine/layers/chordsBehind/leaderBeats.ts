/** The beats a rule that offers chords behind a leader looks at, and where a chord it offers from one of them stops holding (see `chordsBehind.ts`). */
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type {
  ObservedEvent,
  ObservedNote,
} from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  type Chord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

/**
 * The events that begin a beat where the best path takes no chord, from the start of that stretch up to where the leader begins,
 * and those within the last measure heard where the best path takes the leader, or within the measure up to the event given.
 */
export function beatsUnderLeader(
  heard: Heard,
  leader: ChordHypothesis,
  chordAt: (event: number) => ChordHypothesis | undefined,
  lastCounted = heard.eventIndex,
): readonly number[] {
  const latest = heard.events[lastCounted];
  if (latest === undefined) return [];
  let first = leader.start;
  while (first > 0 && chordAt(first - 1) === undefined) first--;
  const found: number[] = [];
  for (let event = first; event <= heard.eventIndex; event++) {
    const at = heard.events[event];
    if (
      at === undefined ||
      !isBeatStart(at) ||
      (event >= leader.start &&
        (at.onset <= latest.onset - latest.measureLength ||
          chordAt(event)?.id !== leader.id))
    )
      continue;
    found.push(event);
  }
  return found;
}

/** The first beat after the start given, heard so far, that strikes a note outside the chord. */
export function firstBeatOutside(
  heard: Heard,
  chord: Chord,
  start: number,
): number | undefined {
  const members = pitchClassesOf(chord);
  for (let event = start + 1; event <= heard.eventIndex; event++) {
    const at = heard.events[event];
    if (
      at !== undefined &&
      isBeatStart(at) &&
      soundingAt(heard, event).some(
        (note) =>
          note.eventIndex === event && !members.includes(note.pitchClass),
      )
    )
      return event;
  }
  return undefined;
}

export function isBeatStart({
  onset,
  measureStart,
  beatLength,
}: ObservedEvent): boolean {
  const beats = (onset - measureStart) / beatLength;
  return Math.abs(beats - Math.round(beats)) * beatLength < TOLERANCE;
}

/** The notes sounding from the event given up to the end given, held into it or struck after it, that hold one of the chord's pitch classes. */
export function membersWithin(
  heard: Heard,
  chord: Chord,
  { start, end }: Readonly<{ start: number; end: number | undefined }>,
): readonly number[] {
  const onset = heard.events[start]?.onset ?? heard.time;
  const members = pitchClassesOf(chord);
  return heard.notes
    .filter(
      (note: ObservedNote) =>
        (end === undefined || note.eventIndex < end) &&
        (note.eventIndex >= start || note.end > onset + TOLERANCE) &&
        members.includes(note.pitchClass),
    )
    .map((note) => note.id);
}
