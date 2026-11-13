/**
 * Lays a hand's steps out in measures of even eighth notes, beamed in fours,
 * with the last note held to the next beat and rests to the end of its measure.
 * Durations count eighth notes.
 */
import { idiv, modBy } from "#core/basics.ts";
import { greedyGroupsOf } from "#core/list.ts";
import type { Pitch } from "#state/scales/pitches.ts";

/** `name` is the note type MusicXML prints, such as "eighth". */
export type Value = Readonly<{
  duration: number;
  name: string;
  dotted: boolean;
}>;

export type Beam = "Begin" | "Continue" | "End";

export type Event =
  | Readonly<{
      kind: "Struck";
      pitches: readonly Pitch[];
      value: Value;
      beam: Beam | undefined;
    }>
  | Readonly<{ kind: "Rest"; value: Value }>;

/** How many durations make a quarter note, as MusicXML's `divisions` states it. */
export const divisionsPerQuarter = 2;

export function measureLength(
  time: Readonly<{ beats: number; beatType: number }>,
): number {
  return idiv(time.beats * 8, time.beatType);
}

export function measures(
  time: Readonly<{ beats: number; beatType: number }>,
  steps: readonly (readonly Pitch[])[],
): Event[][] {
  const length = measureLength(time);
  const chunks = greedyGroupsOf(length, steps);
  const lastIndex = chunks.length - 1;
  return chunks.map((chunk, index) =>
    index === lastIndex ? lastMeasure(time, chunk) : beamed(chunk),
  );
}

export function notesOf(events: readonly Event[]): Pitch[] {
  return events.flatMap((event) =>
    event.kind === "Struck" ? [...event.pitches] : [],
  );
}

/** The last measure: its last note held to the next beat, then rests to the end of the measure. */
function lastMeasure(
  time: Readonly<{ beats: number; beatType: number }>,
  chunk: readonly (readonly Pitch[])[],
): Event[] {
  const last = chunk[chunk.length - 1];
  if (last === undefined) return [];
  const before = chunk.slice(0, -1);
  const beat = idiv(8, time.beatType);
  const lastPosition = chunk.length - 1;
  const held = beat - modBy(beat, lastPosition);
  return [
    ...beamed(before),
    {
      kind: "Struck",
      pitches: last,
      value: valueLasting(held),
      beam: undefined,
    },
    ...rests(lastPosition + held, measureLength(time)),
  ];
}

/** Eighth notes from the start of a measure, each group of four beamed together. */
function beamed(steps: readonly (readonly Pitch[])[]): Event[] {
  return greedyGroupsOf(4, steps).flatMap((group) => {
    const beams = beamsFor(group.length);
    return group.map(
      (pitches, index) =>
        ({
          kind: "Struck",
          pitches,
          value: valueLasting(1),
          beam: beams[index],
        }) satisfies Event,
    );
  });
}

function beamsFor(count: number): (Beam | undefined)[] {
  if (count < 2)
    return Array.from({ length: Math.max(0, count) }, () => undefined);
  return [
    "Begin",
    ...Array.from({ length: count - 2 }, () => "Continue" as const),
    "End",
  ];
}

/** Rests from a position to the end of the measure, each as long as it can be while starting on a multiple of its own length. */
function rests(start: number, end: number): Event[] {
  const events: Event[] = [];
  let position = start;
  for (;;) {
    const length = [8, 4, 2, 1].find(
      (each) => modBy(each, position) === 0 && position + each <= end,
    );
    if (length === undefined) return events;
    events.push({ kind: "Rest", value: valueLasting(length) });
    position += length;
  }
}

function valueLasting(duration: number): Value {
  switch (duration) {
    case 1:
      return { duration: 1, name: "eighth", dotted: false };
    case 2:
      return { duration: 2, name: "quarter", dotted: false };
    case 3:
      return { duration: 3, name: "quarter", dotted: true };
    case 4:
      return { duration: 4, name: "half", dotted: false };
    case 6:
      return { duration: 6, name: "half", dotted: true };
    default:
      return { duration, name: "whole", dotted: false };
  }
}
