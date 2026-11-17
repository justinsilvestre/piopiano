import { describe, expect, it } from "vitest";
import { finished } from "#core/steps.ts";

function* counted(): Generator<void, number, undefined> {
  yield;
  yield;
  return 2;
}

describe("finished", () => {
  it("runs the steps to their end and gives what they return", () => {
    expect(finished(counted())).toBe(2);
  });
});
