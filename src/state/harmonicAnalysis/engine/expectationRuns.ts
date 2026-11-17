/**
 * Expectations a reading raises note by note over its span, kept for the run of notes from the start of the span whose expectations have all been answered.
 * A key may be heard from the start of a piece, so that its span holds every note heard; keeping the answered run means only the notes after it are worked through again.
 * An expectation about a note is answered once, and that answer stands (see `expectationsKept.ts`).
 */
import type { Expectation } from "#state/harmonicAnalysis/engine/expectation.ts";
import { isAnsweredNote } from "#state/harmonicAnalysis/engine/expectationsKept.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import type {
  Observations,
  ObservedNote,
} from "#state/harmonicAnalysis/observations/observations.ts";

type Run = Readonly<{
  at: number;
  firstNoteId: number | undefined;
  lastNoteId: number | undefined;
  count: number;
  expectations: readonly Expectation[];
}>;

/** The answered runs of one way of raising expectations, by the passage and the name of the reading. */
export class ExpectationRuns {
  readonly #runs = new WeakMap<Observations, Map<string, Run>>();

  /**
   * The expectations `raise` gives for each of the notes, in order, for the reading with the given name,
   * taking those of the notes in the run kept for it where the notes begin with that run. A reading's name must say all that `raise` reads of it.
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
    const run =
      kept !== undefined && isStartOf(kept, notes, heard) ? kept : undefined;
    const answered = [...(run?.expectations ?? [])];
    let count = run?.count ?? 0;
    const rest: Expectation[] = [];
    for (const note of notes.slice(count)) {
      const raised = raise(note);
      if (rest.length === 0 && raised.every(isAnsweredNote)) {
        answered.push(...raised);
        count++;
      } else rest.push(...raised);
    }
    if (count > (run?.count ?? 0))
      runs.set(name, runOf(heard, notes.slice(0, count), answered));
    return [...answered, ...rest];
  }
}

/** Whether the notes begin with those of the run, and the run was kept no later than the latest event heard. */
function isStartOf(
  run: Run,
  notes: readonly ObservedNote[],
  heard: Heard,
): boolean {
  return (
    run.at <= heard.eventIndex &&
    run.count <= notes.length &&
    notes[0]?.id === run.firstNoteId &&
    notes[run.count - 1]?.id === run.lastNoteId
  );
}

function runOf(
  heard: Heard,
  notes: readonly ObservedNote[],
  expectations: readonly Expectation[],
): Run {
  return {
    at: heard.eventIndex,
    firstNoteId: notes[0]?.id,
    lastNoteId: notes.at(-1)?.id,
    count: notes.length,
    expectations,
  };
}
