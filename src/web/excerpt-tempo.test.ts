// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { quartersPerMinute } from "./excerpt-tempo";

function element(xml: string): Element {
  return new DOMParser().parseFromString(xml, "application/xml")
    .documentElement;
}

describe("quartersPerMinute", () => {
  it("reads the playback tempo of a sound", () => {
    expect(quartersPerMinute(element('<sound tempo="72"/>'))).toBe(72);
  });

  it("reads a dotted-quarter metronome mark in quarter notes", () => {
    const mark =
      "<direction><direction-type><metronome><beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>60</per-minute></metronome></direction-type></direction>";
    expect(quartersPerMinute(element(mark))).toBe(90);
  });

  it("finds no tempo in a dynamic", () => {
    const dynamic =
      "<direction><direction-type><dynamics><p/></dynamics></direction-type></direction>";
    expect(quartersPerMinute(element(dynamic))).toBeNull();
  });
});
