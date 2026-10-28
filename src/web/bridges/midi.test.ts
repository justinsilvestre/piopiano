import { describe, expect, it } from "vitest";
import { parseNoteEvent } from "./midi";

describe("parseNoteEvent", () => {
  it("reads a note-on with velocity", () => {
    expect(parseNoteEvent([0x90, 60, 100])).toEqual({
      kind: "noteOn",
      midi: 60,
      velocity: 100,
    });
  });

  it("reads a note-on on another channel", () => {
    expect(parseNoteEvent([0x93, 60, 100])).toEqual({
      kind: "noteOn",
      midi: 60,
      velocity: 100,
    });
  });

  it("treats a note-on with zero velocity as a release", () => {
    expect(parseNoteEvent([0x90, 60, 0])).toEqual({
      kind: "noteOff",
      midi: 60,
    });
  });

  it("reads a note-off", () => {
    expect(parseNoteEvent([0x80, 62, 64])).toEqual({
      kind: "noteOff",
      midi: 62,
    });
  });

  it("ignores control changes such as the sustain pedal", () => {
    expect(parseNoteEvent([0xb0, 64, 127])).toBeNull();
  });

  it("ignores truncated messages", () => {
    expect(parseNoteEvent([0x90])).toBeNull();
  });
});
