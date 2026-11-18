import { describe, expect, it } from "vitest";
import { struckAt } from "#state/harmonicAnalysis/engine/chordJudge.ts";
import {
  hypothesisAt,
  snapshotsOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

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

  it("keeps a chord open through a chromatic passing tone and the two passing tones after it that fill a fourth", () => {
    expect(cChordAfter("C5", "E5", "G5", "G#5", "A5", "B5", "C6")?.status).toBe(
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

  it("keeps a chord open where two voices move together by step to notes outside it and on to its members", () => {
    const thirds = [
      ["C4", "E4"],
      ["D4", "F4"],
      ["E4", "G4"],
    ].map((names, index) => ({
      at: index / 4,
      notes: names.map((name) => ({ name, length: 1 / 4 })),
    }));
    expect(hypothesisAt(snapshotsOf(thirds), 2, "chord:0:C")?.status).toBe(
      "Open",
    );
  });

  it("raises its fit as more of its members are heard", () => {
    expect(cChordAfter("C5", "E5", "G5")?.fit).toBe(1);
  });
});

describe("struckAt", () => {
  const passage = observe(stepsOf(melody("C5", "E5", "G5")));

  it("gives the notes struck at an event heard", () => {
    expect(struckAt(heardUpTo(passage, 1), 1).map((note) => note.id)).toEqual([
      1,
    ]);
  });

  it("gives nothing for an event not yet heard", () => {
    expect(struckAt(heardUpTo(passage, 1), 2)).toEqual([]);
  });
});
