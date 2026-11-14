import { describe, expect, it } from "vitest";
import {
  hypothesisAt,
  snapshotsOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { melody } from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** The C-major chord heard from the start, after the whole melody. */
const cChordAfter = (...names: readonly string[]) =>
  hypothesisAt(snapshotsOf(melody(...names)), names.length - 1, "chord:0:C");

describe("judgeEvent", () => {
  it("keeps a chord open through a passing tone that moves on by step to a member", () => {
    expect(cChordAfter("C5", "E5", "D5", "C5")?.status).toBe("Open");
  });

  it("keeps a chord open through a neighbor tone that returns to the member it left", () => {
    expect(cChordAfter("C5", "E5", "F5", "E5")?.status).toBe("Open");
  });

  it("keeps a chord open through two passing tones in a row that fill a fourth", () => {
    expect(cChordAfter("C5", "E5", "G5", "A5", "B5", "C6")?.status).toBe(
      "Open",
    );
  });

  it("ends a chord at a note outside it reached by leap", () => {
    expect(cChordAfter("C5", "E5", "A5")?.end).toBe(2);
  });

  it("ends a chord before a second passing tone that moves on to a third note outside it", () => {
    expect(cChordAfter("C5", "E5", "G5", "A5", "B5", "C#6")?.end).toBe(4);
  });

  it("ends a chord before a decoration once the next note turns back to a different note", () => {
    expect(cChordAfter("C5", "E5", "F5", "D#5")?.end).toBe(2);
  });

  it("raises its support as more of its members are heard", () => {
    expect(cChordAfter("C5", "E5", "G5")?.support).toBe(1);
  });
});
