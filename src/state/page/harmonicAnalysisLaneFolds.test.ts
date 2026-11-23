import { describe, expect, it } from "vitest";
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import {
  foldedLanes,
  rowsShownFolded,
} from "#state/page/harmonicAnalysisLaneFolds.ts";
import type {
  Bar,
  Emphasis,
  Lane,
} from "#state/page/harmonicAnalysisTimeline.ts";

function barIn(row: number, emphasis: Emphasis = "Plain"): Bar {
  return {
    belief: {
      hypothesis: {
        id: `phrase-${row}`,
        layer: "Phrase",
        label: "Phrase",
        claim: "",
      },
      span: { start: 0, end: 1 },
      standing: "Live",
      likelihood: 1,
      shortfall: undefined,
      fit: undefined,
      emergedAt: 0,
    },
    start: 0,
    end: 1,
    row,
    roomEnd: 1,
    leads: row === 0,
    rank: row === 0 ? "MostLikely" : "Behind",
    pieces: undefined,
    change: undefined,
    emphasis,
    group: undefined,
    dropped: undefined,
  };
}

function laneOf(bars: readonly Bar[]): Lane {
  return {
    layer: "Phrase",
    rowCount: Math.max(...bars.map((bar) => bar.row + 1)),
    bars,
    chordless: [],
  };
}

const six = laneOf([0, 1, 2, 3, 4, 5].map((row) => barIn(row)));
const folded = (opened: readonly Layer[] = []) =>
  foldedLanes([six], new Set(opened), rowsShownFolded(false))[0];

describe("foldedLanes", () => {
  describe("when a row has more rows of bars than it shows at first", () => {
    it("draws only the top rows", () => {
      expect(folded()?.rowCount).toBe(3);
    });

    it("leaves out the bars below them", () => {
      expect(folded()?.bars.map((bar) => bar.row)).toEqual([0, 1, 2]);
    });

    it("counts the bars it leaves out", () => {
      expect(folded()?.hiddenCount).toBe(3);
    });
  });

  describe("in a window too short for three rows of bars in every row", () => {
    const inShortWindow = () =>
      foldedLanes([six], new Set(), rowsShownFolded(true))[0];

    it("draws only the top two rows", () => {
      expect(inShortWindow()?.rowCount).toBe(2);
    });

    it("counts the bars it leaves out", () => {
      expect(inShortWindow()?.hiddenCount).toBe(4);
    });
  });

  describe("when the user has opened the row", () => {
    it("draws every row", () => {
      expect(folded(["Phrase"])?.rowCount).toBe(6);
    });

    it("says the row can be folded again", () => {
      expect(folded(["Phrase"])?.isOpened).toBe(true);
    });
  });

  describe("when the chosen reading lies below the top rows", () => {
    const withChosen = laneOf([
      ...[0, 1, 2, 3].map((row) => barIn(row)),
      barIn(4, "Chosen"),
      barIn(5),
    ]);

    it("draws the rows down to the chosen reading's", () => {
      expect(foldedLanes([withChosen], new Set(), 3)[0]?.rowCount).toBe(5);
    });
  });

  describe("when a row has no more rows than it shows at first", () => {
    const two = laneOf([barIn(0), barIn(1)]);

    it("says nothing is left out", () => {
      expect(foldedLanes([two], new Set(), 3)[0]?.hiddenCount).toBe(0);
    });

    it("says the row is not opened, since there is nothing to open", () => {
      expect(foldedLanes([two], new Set(["Phrase"]), 3)[0]?.isOpened).toBe(
        false,
      );
    });
  });
});
