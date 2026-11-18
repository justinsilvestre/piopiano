import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { emerged, from, heard } from "#state/harmonicAnalysis/authoring.ts";
import { beliefIn } from "#state/harmonicAnalysis/belief.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { barPiecesOf } from "#state/page/harmonicAnalysisBarPieces.ts";

const key = (id: string): Hypothesis => ({
  id,
  layer: "Key",
  label: id,
  claim: "",
  rivals: [],
});

/**
 * Eight events a quarter apart. The best path takes "home" over the first two; after them "home" falls beyond the margin,
 * further still over the last two, and "away" is behind over the first two and is taken after them.
 */
const analysis: Analysis = {
  title: "",
  composer: "",
  excerpt: "",
  musicXml: "",
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 2,
  events: [0, 1, 2, 3, 4, 5, 6, 7].map((index) => ({
    ...heard(
      index / 4,
      "",
      ...(index === 0
        ? ["home", "away"].map((id) => ({
            ...emerged(id, from(1, 1)),
            standing: "Live" as const,
          }))
        : []),
    ),
    likelihoods: new Map([
      ["home", 1],
      ["away", 1],
    ]),
    rankings: {
      Key: {
        best: [
          { id: "home", from: 0, to: 2 },
          { id: "away", from: 2, to: 8 },
        ],
        alternatives: [],
        margin: 6,
        shortfallsByPlace: new Map([
          [
            "home",
            [
              { from: 0, to: 2, shortfall: 0 },
              { from: 2, to: 6, shortfall: 10 },
              { from: 6, to: 8, shortfall: 12 },
            ],
          ],
          [
            "away",
            [
              { from: 0, to: 2, shortfall: 4 },
              { from: 2, to: 8, shortfall: 0 },
            ],
          ],
        ]),
      },
    },
  })),
  hypotheses: [key("home"), key("away")],
};

const piecesAt = (subject: Analysis, eventIndex: number, id: string) => {
  const belief = beliefIn(subject, id, eventIndex);
  const end = subject.events[eventIndex + 1]?.onset ?? subject.length;
  return (
    belief &&
    barPiecesOf(subject, eventIndex, belief, { start: belief.span.start, end })
  );
};

describe("barPiecesOf", () => {
  it("draws a key most likely where the best path takes it, and struck through where it first falls beyond the margin, leaving out the rest", () => {
    expect(
      piecesAt(analysis, 7, "home")?.map(({ start, end, rank }) => [
        start,
        end,
        rank,
      ]),
    ).toEqual([
      [0, 0.5, "MostLikely"],
      [0.5, 1.5, "SetAside"],
    ]);
  });

  it("draws a key at its likelihood where the best path does not take it", () => {
    expect(
      piecesAt(analysis, 7, "away")?.map(({ rank, likelihood }) => [
        rank,
        likelihood,
      ]),
    ).toEqual([
      ["Behind", 0.5],
      ["MostLikely", 1],
    ]);
  });

  it("ends the pieces where the bar ends", () => {
    expect(piecesAt(analysis, 3, "away")?.at(-1)?.end).toBe(1);
  });

  describe("in the engine's analysis of Clementi's Sonatina", () => {
    const clementi = engineClementiSonatina();
    const ranksOfG = (eventIndex: number) => [
      ...new Set(
        piecesAt(clementi, eventIndex, "key:0:G")?.map(({ rank }) => rank),
      ),
    ];

    it("draws G major, which the best path never takes, far behind C major before the cadence", () => {
      expect(ranksOfG(44)).toEqual(["FarBehind"]);
    });

    it("draws G major nearer to C major once the cadence is heard", () => {
      expect(ranksOfG(clementi.events.length - 1)).toEqual(["Behind"]);
    });

    it("draws a key the best path takes over its whole bar in one piece", () => {
      expect(piecesAt(clementi, 44, "key:0:C")).toBeUndefined();
    });
  });
});
