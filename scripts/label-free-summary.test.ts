import { describe, expect, it } from "vitest";
import type { LayerFigures, Stretches } from "./label-free-figures.ts";
import type { ScreenFigures } from "./label-free-screen.ts";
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

const NO_SCREEN = {
  barEvents: 0,
  hidings: [],
  rowMoves: [],
  bassDisagreements: [],
  keyDisagreements: [],
} satisfies ScreenFigures;

const resultOf = (
  id: string,
  changes: number,
  late = NONE,
  screen: ScreenFigures = NO_SCREEN,
): SpreadResult => ({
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
  screen,
  screenPlaces: {
    hidings: [],
    rowMoves: [],
    bassDisagreements: screen.bassDisagreements.map((each) => ({
      place: `m${each.start + 1} b1`,
      size: each.time,
    })),
    keyDisagreements: [],
  },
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

describe("spreadFiguresOf for the screen's checks", () => {
  const withScreen = [
    resultOf("one", 0, NONE, {
      ...NO_SCREEN,
      hidings: [
        { event: 3, drawnFor: 2, isShownNext: true, isShownLater: true },
        { event: 9, drawnFor: 5, isShownNext: false, isShownLater: false },
      ],
      bassDisagreements: [{ start: 1, events: 2, time: 1 }],
    }),
    resultOf("other", 0),
  ];

  it("counts the hidings of a piece", () => {
    expect(
      spreadFiguresOf(withScreen)[
        "Numerals row: bars of several chords hidden and shown again"
      ]?.one?.Hidings,
    ).toBe(2);
  });

  it("counts the bars shown again later", () => {
    expect(
      spreadFiguresOf(withScreen)[
        "Numerals row: bars of several chords hidden and shown again"
      ]?.["All pieces"]?.["Shown again later"],
    ).toBe(1);
  });

  it("gives the time the bass differs as a share of the music", () => {
    expect(
      spreadFiguresOf(withScreen)["Rows that contradict each other"]?.one?.[
        "Bass of Voices row differs from the numeral's, % of time"
      ],
    ).toBe(25);
  });
});

describe("spreadSummaryMarkdown", () => {
  it("lists where each piece's readings were preferred late", () => {
    expect(spreadSummaryMarkdown("Spread", RESULTS)).toContain(
      "- **one**: chords m1 b1; keys none",
    );
  });

  it("lists where each piece's bass differs from the numeral's", () => {
    const results = [
      resultOf("one", 0, NONE, {
        ...NO_SCREEN,
        bassDisagreements: [{ start: 1, events: 1, time: 1 }],
      }),
    ];
    expect(spreadSummaryMarkdown("Spread", results)).toContain(
      "bass differs m2 b1; key differs none",
    );
  });
});
