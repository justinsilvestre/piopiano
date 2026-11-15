import { describe, expect, it } from "vitest";
import { writtenAccidental } from "#state/score/writtenAccidental.ts";

const note = (letter: string, alter: number, midi: number) => ({
  spelling: { letter, alter },
  midi,
});

describe("writtenAccidental", () => {
  it("writes nothing for a note the key signature gives", () => {
    expect(writtenAccidental(note("F", 1, 66), 1, [])).toBeUndefined();
  });

  it("writes a sharp for a raised note the key signature does not give", () => {
    expect(writtenAccidental(note("F", 1, 66), 0, [])).toBe("♯");
  });

  it("writes a natural for a note the key signature would raise", () => {
    expect(writtenAccidental(note("F", 0, 65), 1, [])).toBe("♮");
  });

  it("writes a flat in a key with sharps", () => {
    expect(writtenAccidental(note("B", -1, 70), 1, [])).toBe("♭");
  });

  it("writes nothing where an earlier note of the measure on the same line already has it", () => {
    expect(
      writtenAccidental(note("F", 1, 66), 0, [note("F", 1, 66)]),
    ).toBeUndefined();
  });

  it("writes a natural where an earlier note of the measure on the same line raised it", () => {
    expect(writtenAccidental(note("F", 0, 65), 0, [note("F", 1, 66)])).toBe(
      "♮",
    );
  });

  it("ignores an accidental an octave away", () => {
    expect(writtenAccidental(note("F", 1, 66), 0, [note("F", 1, 78)])).toBe(
      "♯",
    );
  });
});
