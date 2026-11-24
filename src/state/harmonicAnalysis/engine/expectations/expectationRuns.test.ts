import { describe, expect, it } from "vitest";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import { ExpectationRuns } from "#state/harmonicAnalysis/engine/expectations/expectationRuns.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const passage = observe(stepsOf(melody("C5", "D5", "E5", "F5", "G5")));

/** An expectation about the note, answered where the note's id is below the given one. */
function expectationOf(note: ObservedNote, answeredBelow: number): Expectation {
  return {
    id: `about:${note.id}`,
    raisedBy: "key",
    presumes: [],
    ground: { kind: "Definition", pattern: {}, condition: "" },
    about: { kind: "Note", noteId: note.id },
    from: note.eventIndex,
    label: "",
    projected: [],
    answers:
      note.id < answeredBelow
        ? [
            {
              outcome: "Met",
              at: note.eventIndex + 1,
              by: { kind: "Note", noteId: note.id + 1 },
            },
          ]
        : [],
    droppedAt: undefined,
  } as unknown as Expectation;
}

/** The notes `raise` is called for when the runs are asked at each event in turn, the notes answered by then being those before it. */
function raisedAt(events: readonly number[]): readonly number[] {
  const runs = new ExpectationRuns();
  const raised: number[] = [];
  for (const event of events) {
    const heard = heardUpTo(passage, event);
    runs.of(heard, "key", heard.notes, (note) => {
      raised.push(note.id);
      return [expectationOf(note, event)];
    });
  }
  return raised;
}

describe("ExpectationRuns", () => {
  it("gives every note's expectations, in the order of the notes", () => {
    const runs = new ExpectationRuns();
    const heard = heardUpTo(passage, 2);
    expect(
      runs
        .of(heard, "key", heard.notes, (note) => [expectationOf(note, 1)])
        .map((each) => each.id),
    ).toEqual(["about:0", "about:1", "about:2"]);
  });

  it("works through only the notes after the answered run at a later event", () => {
    expect(raisedAt([2, 4])).toEqual([0, 1, 2, 2, 3, 4]);
  });

  it("gives the kept run's expectations with the rest at a later event", () => {
    const runs = new ExpectationRuns();
    const raise = (event: number) => (note: ObservedNote) => [
      expectationOf(note, event),
    ];
    runs.of(
      heardUpTo(passage, 2),
      "key",
      heardUpTo(passage, 2).notes,
      raise(2),
    );
    const heard = heardUpTo(passage, 4);
    expect(
      runs.of(heard, "key", heard.notes, raise(4)).map((each) => each.id),
    ).toEqual(["about:0", "about:1", "about:2", "about:3", "about:4"]);
  });

  it("takes the run up from a note within it", () => {
    const runs = new ExpectationRuns();
    const heard = heardUpTo(passage, 4);
    runs.of(heard, "key", heard.notes, (note) => [expectationOf(note, 4)]);
    const raised: number[] = [];
    runs.of(heard, "key", heard.notes.slice(1), (note) => {
      raised.push(note.id);
      return [];
    });
    expect(raised).toEqual([4]);
  });

  it("works through every note again for notes that begin outside the run", () => {
    const runs = new ExpectationRuns();
    const heard = heardUpTo(passage, 4);
    runs.of(heard, "key", heard.notes, (note) => [expectationOf(note, 2)]);
    const raised: number[] = [];
    runs.of(heard, "key", heard.notes.slice(3), (note) => {
      raised.push(note.id);
      return [];
    });
    expect(raised).toEqual([3, 4]);
  });
});
