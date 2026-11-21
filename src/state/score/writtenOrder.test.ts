import { describe, expect, it } from "vitest";
import {
  bar,
  measuresOf,
  stepsOf,
  withEnding,
} from "#state/measureFixtures.ts";
import { writtenOrderOf } from "#state/score/writtenOrder.ts";

const plain = bar([[0, [60]]]);
const withEndings = [plain, withEnding(1, plain), withEnding(2, plain), plain];

/** The steps of the given bars as a performance plays them: the bars at the given positions, in that order. */
const played = (bars: typeof withEndings, order: readonly number[]) => {
  const steps = stepsOf(bars);
  return order
    .flatMap((position) =>
      steps.filter((step) => step.measureIndex === position),
    )
    .map((step, index) => ({ ...step, index }));
};

const writtenOf = (bars: typeof withEndings, order: readonly number[]) =>
  writtenOrderOf(played(bars, order), measuresOf(bars));

describe("writtenOrderOf", () => {
  it("plays each written measure once, leaving out repeats", () => {
    expect(
      writtenOf([plain, plain], [0, 1, 0, 1]).steps.map(
        (step) => step.measureIndex,
      ),
    ).toEqual([0, 1]);
  });

  it("plays once a measure that is repeated on its own", () => {
    expect(
      writtenOf([plain, plain], [0, 0, 1]).steps.map(
        (step) => step.measureIndex,
      ),
    ).toEqual([0, 1]);
  });

  it("takes the last ending and leaves out the earlier ones", () => {
    expect(
      writtenOf(withEndings, [0, 1, 0, 2, 3]).steps.map(
        (step) => step.measureIndex,
      ),
    ).toEqual([0, 2, 3]);
  });

  it("closes the gap that a left-out ending leaves", () => {
    expect(
      writtenOf(withEndings, [0, 1, 0, 2, 3]).steps.map(
        (step) => step.timestamp,
      ),
    ).toEqual([0, 1, 2]);
  });

  it("moves each step's measure start with it", () => {
    expect(
      writtenOf(withEndings, [0, 1, 0, 2, 3]).steps.map(
        (step) => step.measureStart,
      ),
    ).toEqual([0, 1, 2]);
  });

  it("numbers the steps from 0", () => {
    expect(
      writtenOf(withEndings, [0, 1, 0, 2, 3]).steps.map((step) => step.index),
    ).toEqual([0, 1, 2]);
  });

  it("gives the measures kept, each at its new start", () => {
    expect(
      writtenOf(withEndings, [0, 1, 0, 2, 3]).measures.map((measure) => [
        measure.index,
        measure.start,
      ]),
    ).toEqual([
      [0, 0],
      [2, 1],
      [3, 2],
    ]);
  });

  it("keeps a measure of a first ending that no later ending follows", () => {
    expect(
      writtenOf([plain, withEnding(1, plain)], [0, 1]).steps.map(
        (step) => step.measureIndex,
      ),
    ).toEqual([0, 1]);
  });
});
