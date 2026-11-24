/**
 * The notes of the beat heard so far, which a broken chord, an arpeggio or an accompaniment figure spreads out in time.
 * The notes of such a figure are understood as if they sounded at once (Burstein & Straus, p. 125; Kostka, Payne & Almén, pp. 115–16),
 * and a chord is judged by every note of the beat-long stretch it sounds in, a note held into the stretch included (Temperley, 2001, pp. 146–48, 155).
 */
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

export type NotesOfBeat = Readonly<{
  /** The first event of the beat. */
  start: number;
  /** The notes sounding as the beat begins or struck since, up to the latest event, in the order they begin. */
  notes: readonly ObservedNote[];
}>;

/** The notes of the beat the latest event falls in, as a beat of the time signature counts it (a dotted beat in compound meter). */
export function notesOfBeat(heard: Heard): NotesOfBeat {
  const time = beatStartOf(heard);
  return {
    start: firstEventOfBeat(heard),
    notes: heard.notes.filter(
      (note) => note.onset > time - TOLERANCE || note.end > time + TOLERANCE,
    ),
  };
}

/** The first event of the beat the latest event falls in. */
export function firstEventOfBeat(heard: Heard): number {
  const time = beatStartOf(heard);
  const start = heard.events.findIndex(
    (event) => event.onset > time - TOLERANCE,
  );
  return start === -1 ? heard.eventIndex : start;
}

/** When the beat of the latest event begins, in whole notes from the start of the passage. Without a usable beat, the latest event's onset. */
function beatStartOf(heard: Heard): number {
  const event = heard.events[heard.eventIndex];
  if (event === undefined) return heard.time;
  const beat = event.beatLength;
  if (!Number.isFinite(beat) || beat <= 0) return event.onset;
  const beats = Math.floor(
    (event.onset - event.measureStart) / beat + TOLERANCE,
  );
  return event.measureStart + beats * beat;
}
