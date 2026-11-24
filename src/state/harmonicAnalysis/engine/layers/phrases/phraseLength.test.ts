import { describe, expect, it } from "vitest";
import { measuresBetween } from "#state/harmonicAnalysis/engine/layers/phrases/phraseLength.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import type { Step } from "#state/score/step.ts";

/** A quarter note at each of the given times, in whole notes, with the measure numbers given. */
function passageNumbered(
  times: readonly number[],
  measureNumbers: readonly number[],
): readonly Step[] {
  const events: TestEvent[] = times.map((at) => ({
    at,
    notes: [{ name: "C5", length: 0.25 }],
  }));
  return stepsOf(events).map((step, index) => ({
    ...step,
    measureNumber: measureNumbers[index] ?? step.measureNumber,
  }));
}

function measuresOver(steps: readonly Step[]): number {
  const heard = heardUpTo(observe(steps), steps.length - 1);
  return measuresBetween(heard, 0, steps.length - 1);
}

describe("measuresBetween", () => {
  it("counts the measures heard where the numbering skips an ending not played", () => {
    expect(measuresOver(passageNumbered([0, 1, 2, 3], [1, 2, 4, 5]))).toBe(4);
  });

  it("counts the measures heard where the numbering starts again for a repeat played out", () => {
    expect(measuresOver(passageNumbered([0, 1, 2, 3], [7, 8, 1, 2]))).toBe(4);
  });

  it("counts a measure in which no note begins", () => {
    expect(measuresOver(passageNumbered([0, 2.75, 3], [1, 3, 4]))).toBe(4);
  });

  it("counts a measure held over from the one before", () => {
    expect(measuresOver(passageNumbered([0, 2], [1, 3]))).toBe(3);
  });

  it("counts an opening measure shorter than a full one as a measure", () => {
    expect(measuresOver(passageNumbered([0.75, 1, 2], [0, 1, 2]))).toBe(3);
  });
});
