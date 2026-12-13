import { describe, expect, it } from "vitest";
import { heardAtMs, heardAudioSeconds, sentAtMs } from "#web/effects/clocks.ts";

const reading = { contextTime: 10, performanceTime: 5000 };

describe("heardAtMs", () => {
  it("adds the time until the sound reaches the speakers to the reading's performance time", () => {
    expect(heardAtMs(10.25, reading)).toBe(5250);
  });
});

describe("heardAudioSeconds", () => {
  it("advances the reading's audio time by the time elapsed since it was taken", () => {
    expect(heardAudioSeconds(reading, 5500)).toBe(10.5);
  });
});

describe("sentAtMs", () => {
  it("counts from now by the time until the audio clock reaches the sound", () => {
    expect(sentAtMs(10.25, 10, 5000)).toBe(5250);
  });

  it("gives now for a time already past", () => {
    expect(sentAtMs(9.5, 10, 5000)).toBe(5000);
  });
});
