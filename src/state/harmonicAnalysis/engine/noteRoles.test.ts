import { describe, expect, it } from "vitest";
import {
  emptyMemory,
  type Memory,
  remembered,
} from "#state/harmonicAnalysis/engine/noteRoles.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const cMajor = chord("C");

/** The memory after hearing a melody note by note, every note against the C-major chord, or undefined once a note cannot be explained. */
function memoryAfter(...names: readonly string[]): Memory | undefined {
  const observations = observe(stepsOf(melody(...names)));
  let memory: Memory | undefined = emptyMemory;
  for (let event = 0; event < names.length && memory !== undefined; event++)
    memory = remembered(heardUpTo(observations, event), memory, cMajor);
  return memory;
}

describe("remembered", () => {
  it("keeps a note outside the chord pending until the next note in its line", () => {
    expect(
      memoryAfter("C5", "D5")?.pending.map((each) => each.note.midi),
    ).toEqual([74]);
  });

  it("explains a note outside the chord once the line goes on by step to a chord tone", () => {
    expect(memoryAfter("C5", "D5", "E5")?.pending).toEqual([]);
  });

  it("explains a note outside the chord that returns to the chord tone it left", () => {
    expect(memoryAfter("C5", "D5", "C5")?.pending).toEqual([]);
  });

  it("explains two passing tones in a row that fill a fourth", () => {
    expect(memoryAfter("G4", "A4", "B4", "C5")?.pending).toEqual([]);
  });

  it("rules out a note outside the chord left by leap", () => {
    expect(memoryAfter("C5", "D5", "G5")).toBeUndefined();
  });

  it("rules out a note outside the chord reached by leap", () => {
    expect(memoryAfter("C5", "A5")).toBeUndefined();
  });

  it("rules out three notes outside the chord in a row", () => {
    expect(memoryAfter("C5", "C#5", "D5", "D#5", "E5")).toBeUndefined();
  });
});
