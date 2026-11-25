import { describe, expect, it } from "vitest";
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import {
  foldedLanes,
  rowsShownFolded,
} from "#state/page/harmonicAnalysis/laneFolds.ts";
import type {
  Bar,
  Emphasis,
  Lane,
} from "#state/page/harmonicAnalysis/timeline.ts";

function barIn(
  row: number,
  emphasis: Emphasis = "Plain",
  layer: Layer = "Key",
): Bar {
  return {
    belief: {
      hypothesis: {
        id: `${layer}-${row}`,
        layer,
        label: layer,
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

function laneOf(bars: readonly Bar[], layer: Layer = "Key"): Lane {
  return {
    layer,
    rowCount: Math.max(...bars.map((bar) => bar.row + 1)),
    bars,
    chordless: [],
    heardUntil: 1,
  };
}

const six = laneOf([0, 1, 2, 3, 4, 5].map((row) => barIn(row)));
const folded = (opened: readonly Layer[] = []) =>
  foldedLanes([six], new Set(opened), rowsShownFolded(false), new Map())[0];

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
      foldedLanes([six], new Set(), rowsShownFolded(true), new Map())[0];

    it("draws only the top two rows", () => {
      expect(inShortWindow()?.rowCount).toBe(2);
    });

    it("counts the bars it leaves out", () => {
      expect(inShortWindow()?.hiddenCount).toBe(4);
    });
  });

  describe("when the user has opened the row", () => {
    it("draws every row", () => {
      expect(folded(["Key"])?.rowCount).toBe(6);
    });

    it("says the row can be folded again", () => {
      expect(folded(["Key"])?.isOpened).toBe(true);
    });
  });

  describe("when the chosen reading lies below the top rows", () => {
    const withChosen = laneOf([
      ...[0, 1, 2, 3].map((row) => barIn(row)),
      barIn(4, "Chosen"),
      barIn(5),
    ]);

    it("draws the rows down to the chosen reading's", () => {
      expect(
        foldedLanes([withChosen], new Set(), 3, new Map())[0]?.rowCount,
      ).toBe(5);
    });
  });

  describe("when a reading below the top rows is likelier than one they show at the latest note heard", () => {
    const withLikelier = (likelihood: number, end = 1) => {
      const bars = [0, 1, 2, 3, 4].map((row) => barIn(row));
      const shown = bars.map((bar, row) =>
        row >= 2 ? { ...bar, belief: { ...bar.belief, likelihood: 0.5 } } : bar,
      );
      const below = bars[3] as Bar;
      const likelier = {
        ...below,
        end,
        belief: { ...below.belief, likelihood },
      };
      return laneOf([...shown.slice(0, 3), likelier, ...shown.slice(4)]);
    };
    const rowsDrawn = (lane: Lane) =>
      foldedLanes([lane], new Set(), 3, new Map())[0]?.rowCount;

    it("draws the rows down to that reading's", () => {
      expect(rowsDrawn(withLikelier(0.84))).toBe(4);
    });

    it("draws only the top rows where it is no likelier", () => {
      expect(rowsDrawn(withLikelier(0.5))).toBe(3);
    });

    it("draws only the top rows where it has ended before the latest note", () => {
      expect(rowsDrawn(withLikelier(0.84, 0.5))).toBe(3);
    });
  });

  describe("when a row has no more rows than it shows at first", () => {
    const two = laneOf([barIn(0), barIn(1)]);

    it("says nothing is left out", () => {
      expect(foldedLanes([two], new Set(), 3, new Map())[0]?.hiddenCount).toBe(
        0,
      );
    });

    it("says the row is not opened, since there is nothing to open", () => {
      expect(
        foldedLanes([two], new Set(["Key"]), 3, new Map())[0]?.isOpened,
      ).toBe(false);
    });
  });
});

describe("foldedLanes, for a row drawn by lines", () => {
  const onLine = (row: number, line: Bar["line"]) => ({
    ...barIn(row, "Plain", "Phrase"),
    line,
  });
  /** The phrases followed and one other division, with nothing for the form between them, and three bars behind the fold. */
  const phrases = laneOf(
    [
      onLine(0, 1),
      onLine(1, 3),
      ...[2, 3, 4].map((row) => barIn(row, "Plain", "Phrase")),
    ],
    "Phrase",
  );
  const fold = (linesKept = 0, rowsShown = 3) =>
    foldedLanes(
      [phrases],
      new Set(),
      rowsShown,
      new Map([["Phrase", linesKept]]),
    )[0];

  it("draws only the lines it has, not the rows below them", () => {
    expect(fold()?.bars.map((bar) => bar.row)).toEqual([0, 1]);
  });

  it("is as tall as those lines", () => {
    expect(fold()?.rowCount).toBe(2);
  });

  it("counts the bars behind the fold", () => {
    expect(fold()?.hiddenCount).toBe(3);
  });

  it("keeps the height of the lines it had at notes stopped on before", () => {
    expect(fold(3)?.rowCount).toBe(3);
  });

  it("leaves the row kept for a line it lacks here empty", () => {
    expect(fold(3)?.bars.length).toBe(2);
  });

  it("keeps no more lines than a short window has room for", () => {
    expect(fold(3, 1)?.rowCount).toBe(1);
  });
});
