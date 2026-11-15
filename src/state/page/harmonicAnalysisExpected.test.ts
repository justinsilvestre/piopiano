import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { interpretationsAt } from "#state/harmonicAnalysis/interpretation.ts";
import { expectedAt } from "#state/page/harmonicAnalysisExpected.ts";

const analysis = engineClementiSonatina();

/** What the most likely way of hearing the passage expects at the event. */
const expected = (eventIndex: number) =>
  expectedAt(
    analysis,
    eventIndex,
    interpretationsAt(analysis, eventIndex)[0]?.memberIds ?? new Set(),
  );

/** Event 20 is the B on the third beat of measure 4, over the G-major chord; event 26 the downbeat of measure 5; event 35 the F♯ of measure 6. */
describe("expectedAt on Clementi's Sonatina", () => {
  describe("over the G-major chord of measure 4", () => {
    it("expects the C-major chord it leads to as the dominant", () => {
      expect(expected(20).chords.map((chord) => chord.label)).toEqual(["C"]);
    });

    it("draws the expected chord over the beat after the cursor", () => {
      expect(expected(20).chords[0]?.start).toBe(analysis.events[21]?.onset);
    });

    it("expects the leading tone B to rise a letter name, drawn at the next note", () => {
      expect(expected(20).ghosts).toEqual([
        { index: 20, midi: 71, letterSteps: 1, atIndex: 21 },
      ]);
    });
  });

  it("expects nothing more of the G-major chord once the chord after it is heard", () => {
    expect(expected(26).chords).toEqual([]);
  });

  it("expects the seventh of the F♯ half-diminished chord to fall a letter name", () => {
    expect(expected(35).ghosts.map((ghost) => ghost.letterSteps)).toEqual([-1]);
  });

  it("expects nothing at the last note, since nothing comes after it", () => {
    expect(expected(analysis.events.length - 1)).toEqual({
      ghosts: [],
      chords: [],
    });
  });
});
