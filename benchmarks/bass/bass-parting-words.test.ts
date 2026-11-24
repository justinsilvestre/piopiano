import { describe, expect, it } from "vitest";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import {
  engineMemberWords,
  expertBassOf,
  noteNameWithOctave,
} from "./bass-parting-words";

describe("engineMemberWords", () => {
  it("names the root with its note", () => {
    expect(engineMemberWords(chord("C"), 0)).toBe("the root, C");
  });

  it("names the third with its note", () => {
    expect(engineMemberWords(chord("C"), 1)).toBe("the third, E");
  });

  it("says there is no chord member where the chord has no such member", () => {
    expect(engineMemberWords(chord("C"), 3)).toBe("no chord member");
  });

  it("says there is no chord member where none is in the bass", () => {
    expect(engineMemberWords(chord("C"), undefined)).toBe("no chord member");
  });
});

describe("expertBassOf", () => {
  it("names the note of the engine's chord at the experts' member", () => {
    expect(expertBassOf(chord("C"), 1)?.name).toBe("E");
  });

  it("gives the pitch class of that note", () => {
    expect(expertBassOf(chord("C"), 1)?.pitchClass).toBe(4);
  });

  it("names the seventh above the root where the engine's chord is a triad", () => {
    expect(expertBassOf(chord("G"), 3)?.name).toBe("F");
  });

  it("gives no pitch class for a seventh the engine's chord lacks", () => {
    expect(expertBassOf(chord("G"), 3)?.pitchClass).toBeUndefined();
  });
});

describe("noteNameWithOctave", () => {
  it("names middle C as C4", () => {
    expect(
      noteNameWithOctave({ midi: 60, spelling: { letter: "C", alter: 0 } }),
    ).toBe("C4");
  });

  it("keeps the accidental of the spelling", () => {
    expect(
      noteNameWithOctave({ midi: 46, spelling: { letter: "B", alter: -1 } }),
    ).toBe("B♭2");
  });
});
