/**
 * Which note follows which in a melodic line, and in a part of the texture.
 *
 * In Temperley's model of how listeners separate a texture into lines, a line holds one note at a time and lines do not cross (The Cognition of Basic Musical Structures, pp. 97–98).
 * The model prefers small intervals within a line, few lines, and few silent stretches within a line, since a line is not kept in mind across a long silence (pp. 100–101).
 * His implementation prices a leap at 1 per semitone, each new line at 20, and silence within a line at 20 per second,
 * numbers he set by trial and error (p. 102); past a certain silence a new line is the cheaper reading (p. 104).
 * Here a note joins the line of its voice that would cost least by those prices, and starts a new line when every line would cost at least as much as a new one.
 *
 * A part of the texture, unlike a line, goes on across rests: a bass that has stopped sounding stays in the imagination for bars
 * while the upper parts go on (Caplin, Cadence, pp. 246, 249). So each note is also linked to the note of its voice nearest in pitch,
 * however long ago that note sounded, for the rules that follow the bass part.
 *
 * The analysis's own choices: the notated voices are the starting point, notes struck together in one voice are split by register, highest first,
 * and each note is joined as it is heard.
 * Temperley works from pitch and time alone and weighs every line of a passage together (pp. 96–97, 104).
 */
import type { Hand } from "#state/score/hand.ts";

/** Temperley's penalty per semitone of a leap within a line (p. 102). */
const LEAP_PER_SEMITONE = 1;
/** Temperley's penalty for starting a line (p. 102). */
const NEW_LINE = 20;
/** Temperley's penalty per second of silence within a line (p. 102). */
const SILENCE_PER_SECOND = 20;

/** A note to place in a line. `start` and `end` are in seconds of the music as performed. */
export type LineNote = Readonly<{
  id: number;
  midi: number;
  start: number;
  end: number;
  hand: Hand;
  voice: number;
}>;

/** What it costs a note to continue a line, and what it costs to start a new one instead. */
type Pricing = Readonly<{
  costOfJoining: (line: LineNote, note: LineNote) => number;
  newLine: number;
}>;

const LINES: Pricing = {
  costOfJoining: (line, note) =>
    Math.abs(note.midi - line.midi) * LEAP_PER_SEMITONE +
    Math.max(0, note.start - line.end) * SILENCE_PER_SECOND,
  newLine: NEW_LINE,
};

const PARTS: Pricing = {
  costOfJoining: (line, note) => Math.abs(note.midi - line.midi),
  newLine: Number.POSITIVE_INFINITY,
};

/** For each note, by id, the note before it in its line, if any. Notes must be given in the order they are heard. */
export function previousInLine(
  notes: readonly LineNote[],
): ReadonlyMap<number, number> {
  return linked(notes, LINES);
}

/** For each note, by id, the note before it in its part: the note of its voice nearest in pitch, however long ago, if any. Notes must be given in the order they are heard. */
export function previousInPart(
  notes: readonly LineNote[],
): ReadonlyMap<number, number> {
  return linked(notes, PARTS);
}

function linked(
  notes: readonly LineNote[],
  pricing: Pricing,
): ReadonlyMap<number, number> {
  const previous = new Map<number, number>();
  const linesByVoice = new Map<string, LineNote[]>();
  for (const chord of struckTogether(notes)) {
    const voice = `${chord[0]?.hand}:${chord[0]?.voice}`;
    const lines = linesByVoice.get(voice) ?? [];
    linesByVoice.set(voice, joined(lines, chord, pricing, previous));
  }
  return previous;
}

/** The latest note of each line after the chord joins them, recording each note's predecessor. */
function joined(
  latest: readonly LineNote[],
  chord: readonly LineNote[],
  pricing: Pricing,
  previous: Map<number, number>,
): LineNote[] {
  const open = [...latest];
  const next: LineNote[] = [];
  for (const note of [...chord].sort((a, b) => b.midi - a.midi)) {
    const cheapest = cheapestIndex(open, note, pricing);
    const line = cheapest === undefined ? undefined : open[cheapest];
    if (cheapest !== undefined && line !== undefined) {
      previous.set(note.id, line.id);
      open.splice(cheapest, 1);
    }
    next.push(note);
  }
  return [...next, ...open];
}

/** The line the note would continue most cheaply, if that costs less than starting a new line. */
function cheapestIndex(
  lines: readonly LineNote[],
  note: LineNote,
  pricing: Pricing,
): number | undefined {
  let best: number | undefined;
  let bestCost = pricing.newLine;
  lines.forEach((line, index) => {
    const cost = pricing.costOfJoining(line, note);
    if (cost < bestCost) {
      best = index;
      bestCost = cost;
    }
  });
  return best;
}

/** The notes grouped by voice and start, in the order they are heard. */
function struckTogether(notes: readonly LineNote[]): LineNote[][] {
  const groups = new Map<string, LineNote[]>();
  for (const note of notes) {
    const key = `${note.start}:${note.hand}:${note.voice}`;
    groups.set(key, [...(groups.get(key) ?? []), note]);
  }
  return [...groups.values()];
}
