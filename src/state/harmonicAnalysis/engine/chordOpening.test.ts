import { describe, expect, it } from "vitest";
import {
  hypothesisAt,
  snapshotsOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { TestEvent } from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** C, E, and G struck over the given bass. */
const triadOver = (bass: string): readonly TestEvent[] => [
  {
    at: 0,
    notes: [
      { name: "C5", length: 1 },
      { name: "E5", length: 1 },
      { name: "G5", length: 1 },
      { name: bass, length: 1, hand: "LeftHand" },
    ],
  },
];

/** Two notes struck together, the first in the bass. */
const dyad = (bass: string, upper: string): readonly TestEvent[] => [
  {
    at: 0,
    notes: [
      { name: bass, length: 1, hand: "LeftHand" },
      { name: upper, length: 1 },
    ],
  },
];

describe("openedChords", () => {
  it("opens a chord over a bass that is one of its members", () => {
    expect(
      hypothesisAt(snapshotsOf(triadOver("E3")), 0, "chord:0:C"),
    ).toBeDefined();
  });

  it("opens no chord over a bass outside it", () => {
    expect(
      hypothesisAt(snapshotsOf(triadOver("F#3")), 0, "chord:0:C"),
    ).toBeUndefined();
  });

  describe("from two notes", () => {
    it("opens a triad whose root they include", () => {
      expect(
        hypothesisAt(snapshotsOf(dyad("C3", "E5")), 0, "chord:0:C"),
      ).toBeDefined();
    });

    it("opens no triad whose root they leave out", () => {
      expect(
        hypothesisAt(snapshotsOf(dyad("C3", "E5")), 0, "chord:0:Am"),
      ).toBeUndefined();
    });
  });

  describe("from a major triad's seventh struck without its root", () => {
    /** A D major triad over a D3 struck for a beat, then the given left-hand notes on the second beat. */
    const thenOnBeatTwo = (
      ...left: readonly string[]
    ): readonly TestEvent[] => [
      {
        at: 0,
        notes: [
          { name: "D3", length: 0.25, hand: "LeftHand" },
          { name: "F#4", length: 0.5 },
          { name: "A4", length: 0.5 },
        ],
      },
      {
        at: 0.25,
        notes: left.map((name) => ({
          name,
          length: 0.25,
          hand: "LeftHand" as const,
        })),
      },
    ];

    it("opens the dominant seventh chord from where the triad began, while its root is the bass", () => {
      expect(
        hypothesisAt(snapshotsOf(thenOnBeatTwo("C4")), 1, "chord:0:D7"),
      ).toBeDefined();
    });

    it("opens none from where the triad began where the root is struck again with the seventh", () => {
      expect(
        hypothesisAt(snapshotsOf(thenOnBeatTwo("D3", "C4")), 1, "chord:0:D7"),
      ).toBeUndefined();
    });
  });
});
