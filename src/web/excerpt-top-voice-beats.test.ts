// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { beatOf } from "#web/excerpt-top-voice-beats.ts";

function measureIn(beats: number, beatType: number): Element {
  return new DOMParser().parseFromString(
    `<measure><attributes><time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time></attributes></measure>`,
    "application/xml",
  ).documentElement;
}

describe("beatOf", () => {
  it("counts a quarter note as the beat of 3/4", () => {
    expect(beatOf(measureIn(3, 4))).toBe(1);
  });

  it("counts a dotted quarter note as the beat of 6/8", () => {
    expect(beatOf(measureIn(6, 8))).toBe(1.5);
  });

  it("counts an eighth note as the beat of 5/8", () => {
    expect(beatOf(measureIn(5, 8))).toBe(0.5);
  });
});
