/**
 * Which pitch classes were struck over a stretch of the music heard, found without reading every note of the stretch,
 * so that asking about a key heard since the start of a piece costs the same at its end as near its beginning.
 */
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/observations/observations.ts";
import type { PitchClass } from "#state/harmonicAnalysis/observations/pitch.ts";

/** For each event, the latest event up to it at which each pitch class was struck, or -1 where none was. */
const lastStruckByPassage = new WeakMap<Observations, number[][]>();

/** The pitch classes of the notes heard that begin at the events from the first given up to, but not including, the second, from C up. */
export function pitchClassesStruckBetween(
  heard: Heard,
  from: number,
  to: number = heard.eventIndex + 1,
): readonly PitchClass[] {
  const last = Math.min(to, heard.eventIndex + 1) - 1;
  if (last < from) return [];
  const row = lastStruckUpTo(heard, last);
  return PITCH_CLASSES.filter((pitchClass) => (row[pitchClass] ?? -1) >= from);
}

const PITCH_CLASSES: readonly PitchClass[] = Array.from(
  { length: 12 },
  (_, index) => index,
);

/** The row of the given event, extending the rows kept for the passage up to it; each row depends only on the events up to its own. */
function lastStruckUpTo(heard: Heard, event: number): readonly number[] {
  const rows = lastStruckByPassage.get(heard.observations) ?? [];
  lastStruckByPassage.set(heard.observations, rows);
  for (let index = rows.length; index <= event; index++) {
    const row = [...(rows[index - 1] ?? PITCH_CLASSES.map(() => -1))];
    for (const note of heard.observations.struckByEvent[index] ?? [])
      row[note.pitchClass] = index;
    rows.push(row);
  }
  return rows[event] ?? [];
}
