/**
 * Expectations a reading raises note by note over its span, kept for the run of notes whose expectations have all been answered.
 * A key may be heard from the start of a piece, so that its span holds every note heard; keeping the answered run means only the notes after it are worked through again.
 * The notes asked about may begin anywhere within the run, as they do when only the notes within the hindsight are read.
 * An expectation about a note is answered once, and that answer stands (see `expectationsKept.ts`).
 */
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import { isAnsweredNote } from "#state/harmonicAnalysis/engine/expectations/expectationsKept.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type {
  Observations,
  ObservedNote,
} from "#state/harmonicAnalysis/engine/observations/observations.ts";

/** A run of notes in the order they begin, each with the expectations raised about it, added to as later notes are answered. */
type Run = {
  at: number;
  noteIds: number[];
  positions: Map<number, number>;
  expectationsOfNotes: (readonly Expectation[])[];
};

/** The answered runs of one way of raising expectations, by the passage and the name of the reading. */
export class ExpectationRuns {
  readonly #runs = new WeakMap<Observations, Map<string, Run>>();

  /**
   * The expectations `raise` gives for each of the notes, in order, for the reading with the given name,
   * taking those of the notes the run kept for it already holds. A reading's name must say all that `raise` reads of it.
   */
  of(
    heard: Heard,
    name: string,
    notes: readonly ObservedNote[],
    raise: (note: ObservedNote) => readonly Expectation[],
  ): readonly Expectation[] {
    const runs = this.#runs.get(heard.observations) ?? new Map<string, Run>();
    this.#runs.set(heard.observations, runs);
    const kept = runs.get(name);
    const from = kept && startWithin(kept, notes, heard);
    const run =
      kept !== undefined && from !== undefined ? kept : runFrom(heard);
    const start = from ?? 0;
    const held = Math.min(notes.length, run.noteIds.length - start);
    const answered = run.expectationsOfNotes.slice(start, start + held).flat();
    const rest: Expectation[] = [];
    for (const note of notes.slice(held)) {
      const raised = raise(note);
      if (rest.length === 0 && raised.every(isAnsweredNote)) {
        answered.push(...raised);
        add(run, note, raised);
      } else rest.push(...raised);
    }
    if (run.noteIds.length > 0)
      runs.set(name, { ...run, at: heard.eventIndex });
    return [...answered, ...rest];
  }
}

/**
 * Where the notes begin within the run, if the run holds their first note and agrees with them as far as it reaches,
 * and was kept no later than the latest event heard.
 */
function startWithin(
  run: Run,
  notes: readonly ObservedNote[],
  heard: Heard,
): number | undefined {
  const start = run.positions.get(notes[0]?.id ?? -1);
  if (run.at > heard.eventIndex || start === undefined) return undefined;
  const held = Math.min(notes.length, run.noteIds.length - start);
  return notes[held - 1]?.id === run.noteIds[start + held - 1]
    ? start
    : undefined;
}

function runFrom(heard: Heard): Run {
  return {
    at: heard.eventIndex,
    noteIds: [],
    positions: new Map(),
    expectationsOfNotes: [],
  };
}

function add(
  run: Run,
  note: ObservedNote,
  expectations: readonly Expectation[],
): void {
  run.positions.set(note.id, run.noteIds.length);
  run.noteIds.push(note.id);
  run.expectationsOfNotes.push(expectations);
}
