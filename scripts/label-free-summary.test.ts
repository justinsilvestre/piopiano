import { describe, expect, it } from "vitest";
import type { LayerFigures, Stretches } from "./label-free-figures.ts";
import {
  type SpreadResult,
  spreadFiguresOf,
  spreadSummaryMarkdown,
} from "./label-free-summary.ts";

const NONE: Stretches = { time: 0, starts: [] };

const layerWith = (changes: number, late = NONE): LayerFigures => ({
  changes,
  blankAtTheTime: NONE,
  blankInHindsight: NONE,
  late,
});

const resultOf = (id: string, changes: number, late = NONE): SpreadResult => ({
  id,
  kind: "Minuets",
  measures: 4,
  figures: {
    events: 8,
    time: 4,
    chord: layerWith(changes, late),
    key: layerWith(0),
    keys: 4,
    chords: 8,
  },
  latePlaces: { chord: late.starts.map((each) => `m${each + 1} b1`), key: [] },
});

const RESULTS = [
  resultOf("one", 2, { time: 1, starts: [0] }),
  resultOf("other", 6),
];

describe("spreadFiguresOf", () => {
  it("gives the changes per measure over all pieces", () => {
    expect(
      spreadFiguresOf(RESULTS)["Changes of the preferred reading"]?.[
        "All pieces"
      ]?.["Chord changes per measure"],
    ).toBe(1);
  });

  it("gives a piece's late chords as a share of its time", () => {
    expect(
      spreadFiguresOf(RESULTS)[
        "Readings preferred in the end that were not offered when heard"
      ]?.one?.["Chord preferred late, % of time"],
    ).toBe(25);
  });

  it("totals each kind", () => {
    expect(
      spreadFiguresOf(RESULTS)["Readings offered at each moment, in hindsight"]
        ?.Minuets?.Chords,
    ).toBe(2);
  });
});

describe("spreadSummaryMarkdown", () => {
  it("lists where each piece's readings were preferred late", () => {
    expect(spreadSummaryMarkdown("Spread", RESULTS)).toContain(
      "- **one**: chords m1 b1; keys none",
    );
  });
});
