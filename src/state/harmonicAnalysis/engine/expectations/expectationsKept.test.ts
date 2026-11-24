import { describe, expect, it } from "vitest";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import {
  ExpectationsKept,
  isSpanHeard,
} from "#state/harmonicAnalysis/engine/expectations/expectationsKept.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const passage = observe(stepsOf(melody("C5", "D5", "E5", "F5")));
const other = observe(stepsOf(melody("C5", "D5", "E5", "F5")));

function expectationForTest(isAnswered: boolean): Expectation {
  return {
    id: "expectation",
    raisedBy: "reading",
    presumes: [],
    ground: { kind: "Definition", pattern: {}, condition: "" },
    about: { kind: "Note", noteId: 0 },
    from: 0,
    label: "",
    projected: [],
    answers: isAnswered
      ? [{ outcome: "Met", at: 1, by: { kind: "Note", noteId: 1 } }]
      : [],
    droppedAt: undefined,
  } as unknown as Expectation;
}

/** How many times the raiser is called when asked at each of the given points, for the same reading. */
function raisedCount(
  asked: readonly Readonly<{
    heard: ReturnType<typeof heardUpTo>;
    others?: readonly unknown[];
    isHeardInFull?: boolean;
  }>[],
  isAnswered = true,
): number {
  const kept = new ExpectationsKept();
  const reading = {};
  let count = 0;
  for (const { heard, others = [], isHeardInFull = true } of asked)
    kept.of(heard, [reading, ...others], isHeardInFull, () => {
      count++;
      return [expectationForTest(isAnswered)];
    });
  return count;
}

describe("ExpectationsKept", () => {
  it("keeps answered expectations of a reading heard in full", () => {
    expect(
      raisedCount([
        { heard: heardUpTo(passage, 1) },
        { heard: heardUpTo(passage, 2) },
      ]),
    ).toBe(1);
  });

  it("raises them again while one is unanswered", () => {
    expect(
      raisedCount(
        [{ heard: heardUpTo(passage, 1) }, { heard: heardUpTo(passage, 2) }],
        false,
      ),
    ).toBe(2);
  });

  it("raises them again while the reading is not heard in full", () => {
    expect(
      raisedCount([
        { heard: heardUpTo(passage, 1), isHeardInFull: false },
        { heard: heardUpTo(passage, 2) },
      ]),
    ).toBe(2);
  });

  it("raises them again once another source differs", () => {
    expect(
      raisedCount([
        { heard: heardUpTo(passage, 1), others: ["one"] },
        { heard: heardUpTo(passage, 2), others: ["two"] },
      ]),
    ).toBe(2);
  });

  it("raises them again in another passage", () => {
    expect(
      raisedCount([
        { heard: heardUpTo(passage, 1) },
        { heard: heardUpTo(other, 2) },
      ]),
    ).toBe(2);
  });

  it("raises them again at an earlier event", () => {
    expect(
      raisedCount([
        { heard: heardUpTo(passage, 2) },
        { heard: heardUpTo(passage, 1) },
      ]),
    ).toBe(2);
  });
});

describe("isSpanHeard", () => {
  it("is true once the event the span ends at has been heard", () => {
    expect(isSpanHeard(heardUpTo(passage, 1), { end: 2 })).toBe(true);
  });

  it("is false while the span reaches past the latest event", () => {
    expect(isSpanHeard(heardUpTo(passage, 1), { end: 3 })).toBe(false);
  });

  it("is false while the span has no end", () => {
    expect(isSpanHeard(heardUpTo(passage, 3), { end: undefined })).toBe(false);
  });
});
