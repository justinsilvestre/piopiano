import { describe, expect, it } from "vitest";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { leadingToneCostsAmong } from "#state/harmonicAnalysis/engine/layers/chords/leadingToneContext.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import type { Quality } from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

/** Three beats of 4/4: a chord on the first, B–D–F with the given notes on the second, and C–E on the third, heard to the third. */
function heardWith(
  first: readonly string[],
  second: readonly string[],
): ReturnType<typeof heardUpTo> {
  const notesOf = (names: readonly string[]) =>
    names.map((name) => ({ name, length: 1 / 4 }));
  return heardUpTo(
    observe(
      stepsOf([
        { at: 0, notes: notesOf(first) },
        { at: 1 / 4, notes: notesOf(["D4", "F4", ...second]) },
        { at: 2 / 4, notes: notesOf(["C4", "E4", "C5"]) },
      ]),
    ),
    2,
  );
}

const WITH_DOMINANT_ROOT = ["G4", "B4"];
const WITHOUT_DOMINANT_ROOT = ["B4"];
const C_MAJOR = ["C4", "E4", "G4"];
const F_MAJOR = ["F4", "A4", "C5"];

function chordOver(
  id: string,
  span: readonly [number, number | undefined],
  [root, quality]: readonly [string, Quality],
): ChordHypothesis {
  return { ...chordForTest(id, span), chord: chord(root, quality) };
}

/** What a path pays to pass from the first chord to the second, in the passage given. */
function linkCost(
  heard: ReturnType<typeof heardUpTo>,
  before: ChordHypothesis,
  after: ChordHypothesis,
): number {
  const hypotheses = new Map<string, Hypothesis>(
    [before, after].map((each) => [each.id, each]),
  );
  return leadingToneCostsAmong(heard, hypotheses)(after)(before.id);
}

const leadingTone = chordOver("vii", [1, 2], ["B", "Diminished"]);
const tonicBefore = chordOver("I", [0, 1], ["C", "Major"]);
const subdominantBefore = chordOver("IV", [0, 1], ["F", "Major"]);
const tonicAfter = chordOver("I after", [2, undefined], ["C", "Major"]);
const submediantAfter = chordOver("vi after", [2, undefined], ["A", "Minor"]);

describe("leadingToneCostsAmong", () => {
  describe("for vii° with the dominant's root heard", () => {
    const heard = heardWith(F_MAJOR, WITH_DOMINANT_ROOT);

    it("costs nothing after a tonic triad", () => {
      expect(linkCost(heard, tonicBefore, leadingTone)).toBe(0);
    });

    it("costs something after another chord", () => {
      expect(linkCost(heard, subdominantBefore, leadingTone)).toBeGreaterThan(
        0,
      );
    });

    it("costs nothing before a tonic triad", () => {
      expect(linkCost(heard, leadingTone, tonicAfter)).toBe(0);
    });

    it("costs something before another chord", () => {
      expect(linkCost(heard, leadingTone, submediantAfter)).toBeGreaterThan(0);
    });
  });

  describe("for vii° with the top voice rising from 6̂ into its root", () => {
    it("costs nothing after another chord", () => {
      const heard = heardWith(["F4", "C5", "A5"], ["G4", "B5"]);
      expect(linkCost(heard, subdominantBefore, leadingTone)).toBe(0);
    });
  });

  describe("for vii° without the dominant's root", () => {
    it("costs nothing after another chord", () => {
      const heard = heardWith(C_MAJOR, WITHOUT_DOMINANT_ROOT);
      expect(linkCost(heard, subdominantBefore, leadingTone)).toBe(0);
    });
  });
});
