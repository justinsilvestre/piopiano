/**
 * Expectations about notes kept from one event to the next once nothing more can change them.
 * An expectation about a note is answered once by the note that carries on its voice, and that answer stands,
 * so a reading heard in full whose expectations have all been answered raises the same ones at every later event.
 * Keeping them saves working through readings heard long ago again at every event.
 */
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/engine/observations/observations.ts";

/** What raised the expectations: an object that stays the same while what it says does, followed by any other values they were raised from. */
export type Sources = readonly [object, ...unknown[]];

type Entry = Readonly<{
  others: readonly unknown[];
  observations: Observations;
  at: number;
  expectations: readonly Expectation[];
}>;

/** The expectations one way of raising them gave, by what they were raised from. */
export class ExpectationsKept {
  readonly #entries = new WeakMap<object, Entry[]>();

  /**
   * The expectations `raise` gives for the sources, or those it gave at an earlier event for the same sources,
   * once the sources had been heard in full and every expectation about a note they raised had been answered.
   */
  of(
    heard: Heard,
    [first, ...others]: Sources,
    isHeardInFull: boolean,
    raise: () => readonly Expectation[],
  ): readonly Expectation[] {
    const entries = this.#entries.get(first) ?? [];
    const entry = entries.find((each) => isSameAs(each, others, heard));
    if (entry !== undefined) return entry.expectations;
    const expectations = raise();
    if (isHeardInFull && expectations.every(isAnsweredNote))
      this.#entries.set(first, [
        ...entries,
        {
          others,
          observations: heard.observations,
          at: heard.eventIndex,
          expectations,
        },
      ]);
    return expectations;
  }
}

/** Whether the entry was kept for the same sources, earlier in the same passage. */
function isSameAs(
  entry: Entry,
  others: readonly unknown[],
  heard: Heard,
): boolean {
  return (
    entry.observations === heard.observations &&
    entry.at <= heard.eventIndex &&
    entry.others.length === others.length &&
    entry.others.every((each, index) => each === others[index])
  );
}

/** Whether the expectation is about a note and has been answered, so that its answer stands. */
export function isAnsweredNote(expectation: Expectation): boolean {
  return expectation.about.kind === "Note" && expectation.answers.length > 0;
}

/** Whether every note in the hypothesis's span has been heard, so that the notes within it are all known. */
export function isSpanHeard(
  heard: Heard,
  hypothesis: Readonly<{ end: number | undefined }>,
): boolean {
  return hypothesis.end !== undefined && hypothesis.end <= heard.eventIndex + 1;
}
