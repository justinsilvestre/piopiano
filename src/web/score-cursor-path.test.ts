import { describe, expect, it } from "vitest";
import { followsOn } from "#web/score-cursor-path.ts";

describe("followsOn", () => {
  it("accepts a later time in the same measure", () => {
    expect(
      followsOn({ time: 0, measureIndex: 0 }, { time: 0.25, measureIndex: 0 }),
    ).toBe(true);
  });

  it("accepts the first time of the next measure", () => {
    expect(
      followsOn({ time: 0.75, measureIndex: 0 }, { time: 1, measureIndex: 1 }),
    ).toBe(true);
  });

  it("rejects a jump back to an earlier time, as at a repeat sign", () => {
    expect(
      followsOn({ time: 1.75, measureIndex: 1 }, { time: 0, measureIndex: 0 }),
    ).toBe(false);
  });

  it("rejects a jump over a measure, as over a first ending", () => {
    expect(
      followsOn({ time: 1.75, measureIndex: 1 }, { time: 3, measureIndex: 3 }),
    ).toBe(false);
  });

  it("rejects staying at the same time", () => {
    expect(
      followsOn({ time: 1, measureIndex: 1 }, { time: 1, measureIndex: 1 }),
    ).toBe(false);
  });
});
