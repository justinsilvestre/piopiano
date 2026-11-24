/** Where the melody pauses: a boundary of grouping heard at a long note (the gap rule of Temperley, The Cognition of Basic Musical Structures, 2001, p. 68). */

import {
  type Heard,
  hasStopped,
  topAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";

/**
 * Whether the melody pauses before the event: the last note of the top voice before it lasts at least a beat until the next begins,
 * and no less than the note before it did. Undefined while the next note of the top voice has not been heard.
 * Where the music stops with no next note, the melody pauses there: the last note of a melody ends a phrase (Temperley, p. 71).
 */
export function pausesBefore(heard: Heard, end: number): boolean | undefined {
  const last = topAt(heard, end - 1);
  const next = topAt(heard, nextTopChange(heard, end, last));
  if (last !== undefined && next === undefined && hasStopped(heard))
    return true;
  if (last === undefined || next === undefined) return undefined;
  const before = topBefore(heard, end, last);
  const beat = beatLengthOf(
    heard.events[end - 1]?.timeSignature ?? { beats: 4, beatType: 4 },
  );
  const lasted = next.onset - last.onset;
  return (
    lasted >= beat &&
    (before === undefined || lasted >= last.onset - before.onset)
  );
}

/** The first event from the given one whose top voice is not the given note, or one past the latest event where there is none. */
function nextTopChange(
  heard: Heard,
  from: number,
  note: ObservedNote | undefined,
): number {
  let event = from;
  while (event <= heard.eventIndex && topAt(heard, event)?.id === note?.id)
    event++;
  return event;
}

/** The latest note in the top voice before the event other than the given one. */
function topBefore(
  heard: Heard,
  end: number,
  note: ObservedNote,
): ObservedNote | undefined {
  for (let event = end - 1; event >= 0; event--) {
    const top = topAt(heard, event);
    if (top !== undefined && top.id !== note.id) return top;
  }
  return undefined;
}
