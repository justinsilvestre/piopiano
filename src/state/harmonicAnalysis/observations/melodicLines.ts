/**
 * Which note follows which in a melodic line. A notated voice is the starting point:
 * notes struck together in one voice are split into lines by register,
 * and a later note joins the line whose latest note is nearest in pitch, so a step continues a line rather than a leap.
 * Temperley's model of how listeners separate a texture into lines holds one note at a time in a line, keeps lines from crossing,
 * and prefers small intervals within a line (The Cognition of Basic Musical Structures, pp. 98–100).
 * Starting from the notated voices and joining each note as it is heard are the analysis's choices: Temperley works from pitch and time alone,
 * and weighs every line of a passage together (pp. 96–97, 104).
 */
import type { Hand } from "#state/score/hand.ts";

export type LineNote = Readonly<{
  id: number;
  midi: number;
  onset: number;
  hand: Hand;
  voice: number;
}>;

/** For each note, by id, the note before it in its line, if any. Notes must be given in the order they are heard. */
export function previousInLine(
  notes: readonly LineNote[],
): ReadonlyMap<number, number> {
  const previous = new Map<number, number>();
  const linesByVoice = new Map<string, LineNote[]>();
  for (const chord of struckTogether(notes)) {
    const voice = `${chord[0]?.hand}:${chord[0]?.voice}`;
    const lines = linesByVoice.get(voice) ?? [];
    linesByVoice.set(voice, joined(lines, chord, previous));
  }
  return previous;
}

/** The latest note of each line after the chord joins them, recording each note's predecessor. */
function joined(
  latest: readonly LineNote[],
  chord: readonly LineNote[],
  previous: Map<number, number>,
): LineNote[] {
  const open = [...latest];
  const next: LineNote[] = [];
  for (const note of [...chord].sort((a, b) => b.midi - a.midi)) {
    const nearest = nearestIndex(open, note.midi);
    const line = nearest === undefined ? undefined : open[nearest];
    if (nearest !== undefined && line !== undefined) {
      previous.set(note.id, line.id);
      open.splice(nearest, 1);
    }
    next.push(note);
  }
  return [...next, ...open];
}

function nearestIndex(
  lines: readonly LineNote[],
  midi: number,
): number | undefined {
  let best: number | undefined;
  lines.forEach((line, index) => {
    const bestLine = best === undefined ? undefined : lines[best];
    if (
      bestLine === undefined ||
      Math.abs(line.midi - midi) < Math.abs(bestLine.midi - midi)
    )
      best = index;
  });
  return best;
}

/** The notes grouped by voice and onset, in the order they are heard. */
function struckTogether(notes: readonly LineNote[]): LineNote[][] {
  const groups = new Map<string, LineNote[]>();
  for (const note of notes) {
    const key = `${note.onset}:${note.hand}:${note.voice}`;
    groups.set(key, [...(groups.get(key) ?? []), note]);
  }
  return [...groups.values()];
}
