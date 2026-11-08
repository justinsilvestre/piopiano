import { describe, expect, it } from "vitest";
import { wallClockMs } from "./audio";

describe("wallClockMs", () => {
  it("adds the audio clock's lead to the current wall-clock time", () => {
    expect(wallClockMs(10.25, 10, 5000)).toBe(5250);
  });
});
