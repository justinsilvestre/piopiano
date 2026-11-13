/**
 * The right hand's top line: the highest note at each moment, without the chord notes and second voices beneath it.
 */

import { sort, sortBy } from "#core/compare.ts";
import { equals } from "#core/equals.ts";
import { partition } from "#core/list.ts";
import type { Note, Step } from "#state/score/step.ts";

/**
 * The steps with only the right hand's top line. At each step the highest note the right hand strikes is kept,
 * unless a note kept earlier still sounds at or above it. A tied continuation is kept when the note it continues was,
 * and counts as struck when that note is not among the steps, as at the start of an excerpt.
 * A rest of the right hand is kept only where none of its kept notes sounds.
 */
export function steps(given: readonly Step[]): Step[] {
  return follow(given, fresh)[0];
}

/**
 * The right hand's notes that sound on from the steps followed so far: those kept in the line, and those left out of it.
 */
export type Line = Readonly<{
  kept: readonly Held[];
  dropped: readonly Held[];
}>;

/**
 * The line before any step.
 */
export const fresh = { kept: [], dropped: [] } satisfies Line;

/**
 * Follows the line through some more steps, giving the steps with only the line, and the line after them.
 */
export function follow(
  given: readonly Step[],
  line: Line,
): readonly [Step[], Line] {
  const done: Step[] = [];
  let progress: Line = line;
  for (const step of given) {
    const next = keepTop(step, progress);
    done.push(next.step);
    progress = { kept: next.kept, dropped: next.dropped };
  }
  return [done, progress];
}

/**
 * Whether two lines hold the same notes sounding at the given time, so that following either from there gives the same steps.
 */
export function agrees(time: number, a: Line, b: Line): boolean {
  const reaching = (held: readonly Held[]) =>
    sort(
      held
        .filter(([, end]) => end > time - tolerance)
        .map(([midi, end]) => [midi, Math.round(end * 192)] as const),
    );
  return (
    equals(reaching(a.kept), reaching(b.kept)) &&
    equals(reaching(a.dropped), reaching(b.dropped))
  );
}

/**
 * A note of the right hand, as its MIDI number and the time it stops sounding.
 */
type Held = readonly [midi: number, end: number];

function keepTop(
  step: Step,
  progress: Line,
): { step: Step; kept: Held[]; dropped: Held[] } {
  const reaching = (held: readonly Held[]) =>
    held.filter(([, end]) => end > step.timestamp - tolerance);
  const isAmong = (held: readonly Held[], note: Note) =>
    held.some(([midi]) => midi === note.midi);
  const [right, left] = partition(
    (each) => each.hand === "RightHand",
    step.notes,
  );
  const continued = right.filter(
    (each) => each.tiedFromPrevious && isAmong(reaching(progress.kept), each),
  );
  const sounding = [
    ...progress.kept.filter(([, end]) => end > step.timestamp + tolerance),
    ...continued.map((each) => heldOf(step, each)),
  ];
  const top = sortBy(
    (each) => -each.midi,
    right.filter(
      (each) =>
        !each.tiedFromPrevious ||
        !isAmong(
          [...reaching(progress.kept), ...reaching(progress.dropped)],
          each,
        ),
    ),
  )
    .slice(0, 1)
    .filter((each) => sounding.every(([midi]) => midi < each.midi));
  const kept = [...continued, ...top];
  const rests = step.rests.filter(
    (each) => each.hand !== "RightHand" || sounding.length + top.length === 0,
  );
  return {
    step: { ...step, notes: [...kept, ...left], rests },
    kept: [...top.map((each) => heldOf(step, each)), ...sounding],
    dropped: [
      ...right
        .filter((each) => !kept.some((other) => isSameNote(each, other)))
        .map((each) => heldOf(step, each)),
      ...reaching(progress.dropped),
    ],
  };
}

/**
 * Whether two notes are equal. It gives what `==` gives, but compares the pitches first, which is faster when they differ.
 */
function isSameNote(a: Note, b: Note): boolean {
  return a.midi === b.midi && equals(a, b);
}

function heldOf(step: Step, note: Note): Held {
  return [note.midi, step.timestamp + note.durationWholeNotes];
}

const tolerance = 1.0e-6;
