/**
 * How late a note that waits for its resolution may be answered: a nonchord tone, a chordal seventh, or a tendency tone.
 * - Kostka, Payne & Almén define a nonchord tone by how it is approached and left (p. 186), and allow other tones between a suspension
 *   and its resolution only as embellishments of it (p. 196). A chordal seventh almost always resolves down by step (p. 219);
 *   its resolution is sometimes delayed, and only rarely not employed (p. 254).
 * - Burstein & Straus let a seventh's resolution wait while its chord is repeated, or pass to another voice, until a new harmony enters (p. 106).
 * So such a note is answered by its voice within a reach, and past it the expectation lapses unanswered. The reach ends at the later of two points:
 * the end of the first harmony that follows the note's own, and the end of the measure after the note's.
 * The harmonies are read from the best path of chords heard at the time. In a broken-chord texture one harmony as the books mean it unfolds
 * across the beat (Kostka, Payne & Almén, pp. 115–116, 134), so the path may change chord within it; the measure keeps the reach from being shorter than that.
 * A stretch with no chord heard continues the harmony before it.
 * The reach is heard to pass at an event, and a note struck at that event still counts, since the event is heard before it is known to lie past the reach.
 * Once passed, a reach stays as it was heard to end, so that an answer, once given, is final.
 */
import { equals } from "#core/equals.ts";
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { Reach } from "#state/harmonicAnalysis/engine/observations/impliedVoice.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";

/** A stretch of the best path heard as one chord, from one event up to the event the next begins at, or undefined while it is still heard. */
export type Harmony = Readonly<{
  chord: Chord;
  from: number;
  to: number | undefined;
}>;

/**
 * The reaches heard to pass by an event, and the notes whose reach has not passed yet.
 * The ends are kept once, in a record shared by the reaches of later events, and those of later events are not seen.
 */
export type Reaches = Readonly<{
  ledger: Ledger;
  event: number;
  waiting: readonly ObservedNote[];
}>;

type Ledger = { ends: Map<number, number>; latest: number };

/** The reaches before any event is heard. */
export function noReaches(): Reaches {
  return { ledger: { ends: new Map(), latest: -1 }, event: -1, waiting: [] };
}

/** The reach of the note: the first event past it, once it has passed by the event the reaches were kept for. */
export function reachOf(reaches: Reaches, noteId: number): Reach {
  const end = reaches.ledger.ends.get(noteId);
  return {
    end: end !== undefined && end <= reaches.event + 1 ? end : undefined,
  };
}

/** The reaches after the latest event heard, given the harmonies of the best path of chords heard at it. */
export function reachesAfter(
  reaches: Reaches,
  heard: Heard,
  harmonies: readonly Harmony[],
): Reaches {
  const ledger = ledgerAsOf(reaches);
  const waiting: ObservedNote[] = [];
  for (const note of [
    ...reaches.waiting,
    ...(heard.observations.struckByEvent[heard.eventIndex] ?? []),
  ])
    if (isReachPassed(heard, harmonies, note))
      ledger.ends.set(note.id, heard.eventIndex + 1);
    else waiting.push(note);
  ledger.latest = heard.eventIndex;
  return { ledger, event: heard.eventIndex, waiting };
}

/** Whether, by the latest event heard, both the harmony after the note's own and the measure after the note's have ended. */
export function isReachPassed(
  heard: Heard,
  harmonies: readonly Harmony[],
  note: ObservedNote,
): boolean {
  return (
    isMeasureAfterPassed(heard, note) &&
    harmonyAfter(harmonies, note.eventIndex)?.to !== undefined
  );
}

/** The harmonies of the best path of chords, with the chords that repeat one chord joined. The last is still heard. */
export function harmoniesOf(
  path: readonly Segment[],
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly Harmony[] {
  const harmonies: Harmony[] = [];
  for (const segment of path) {
    const found = hypotheses.get(segment.id);
    if (found?.kind !== "Chord") continue;
    const last = harmonies.at(-1);
    if (last !== undefined && equals(last.chord, found.chord)) continue;
    if (last !== undefined)
      harmonies[harmonies.length - 1] = { ...last, to: segment.from };
    harmonies.push({ chord: found.chord, from: segment.from, to: undefined });
  }
  return harmonies;
}

/** The harmony after the one heard at the event, or the first harmony where none is heard there yet. */
function harmonyAfter(
  harmonies: readonly Harmony[],
  event: number,
): Harmony | undefined {
  const index = firstEndingAfter(harmonies, event);
  const own = harmonies[index];
  return own !== undefined && own.from <= event ? harmonies[index + 1] : own;
}

/** Whether the latest event heard lies past the measure after the note's. */
function isMeasureAfterPassed(heard: Heard, note: ObservedNote): boolean {
  const at = heard.events[note.eventIndex];
  const latest = heard.events[heard.eventIndex];
  if (at === undefined || latest === undefined) return false;
  return latest.measureStart > at.measureStart + at.measureLength + EPSILON;
}

const EPSILON = 1e-9;

/** The index of the first harmony still heard after the event, found by halving the range searched, since harmonies end in order. */
function firstEndingAfter(
  harmonies: readonly Harmony[],
  event: number,
): number {
  let low = 0;
  let high = harmonies.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    const to = harmonies[middle]?.to;
    if (to !== undefined && to <= event) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** The record of ends as the reaches see it, copied without later ends where it has already been carried past their event. */
function ledgerAsOf(reaches: Reaches): Ledger {
  const { ledger, event } = reaches;
  if (ledger.latest <= event) return ledger;
  const ends = [...ledger.ends].filter(([, end]) => end <= event + 1);
  return { ends: new Map(ends), latest: event };
}
