import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { analysisOf, init, type Model } from "#state/page/harmonicAnalysis.ts";
import {
  coverageLine,
  eventCount,
  progressLine,
  unworkedLeft,
  waitingLine,
} from "#state/page/harmonicAnalysisProgress.ts";

const piece = { id: "sonatina", title: "Sonatina", composer: "Clementi" };
const opened = { kind: "Piece", piece } as const;

/** The first two measures of the Clementi example, worked out so far, of a passage of eight measures and 60 events. */
const soFar = {
  ...engineClementiSonatina(),
  events: engineClementiSonatina().events.filter((event) => event.onset < 2),
};

const analysing = (lastMeasureOfPiece: number | undefined): Model => ({
  ...init,
  source: "Passage",
  prepared: {
    kind: "Analysing",
    opened,
    events: 60,
    lastMeasureOfPiece,
    soFar,
  },
});

describe("progressLine", () => {
  it("says how far the analysis has come while it is worked out", () => {
    expect(progressLine(analysing(undefined))).toBe(
      "Worked out up to measure 2 of 8.",
    );
  });

  it("says nothing once the analysis is worked out", () => {
    expect(progressLine(init)).toBeUndefined();
  });
});

describe("coverageLine", () => {
  it("says which measures the analysis covers when the piece is longer", () => {
    expect(coverageLine(analysing(48))).toBe(
      "For now the analysis covers measures 1 to 8 of this piece.",
    );
  });

  it("says nothing when the analysis covers the whole piece", () => {
    expect(coverageLine(analysing(8))).toBeUndefined();
  });
});

describe("eventCount", () => {
  it("counts every event of the passage while its analysis is worked out", () => {
    expect(eventCount(analysing(undefined))).toBe(60);
  });

  it("counts the events of the analysis shown otherwise", () => {
    expect(eventCount(init)).toBe(analysisOf(init).events.length);
  });
});

describe("waitingLine", () => {
  it("says the score is being read", () => {
    expect(waitingLine({ kind: "Loading", opened })).toBe("Reading the score…");
  });

  it("says the first measures are being worked out", () => {
    expect(
      waitingLine({
        kind: "Analysing",
        opened,
        events: 60,
        lastMeasureOfPiece: 8,
        soFar: undefined,
      }),
    ).toBe("Working out the harmonies of the first measures…");
  });

  it("says plainly that a piece could not be analysed", () => {
    expect(
      waitingLine({ kind: "Failed", opened, reason: "Out of memory." }),
    ).toBe("Sorry, the app couldn’t work out the harmonies of this piece.");
  });
});

describe("unworkedLeft", () => {
  const placement = { lefts: [0, 10, 20, 30, 40, 50, 60, 70], width: 80 };
  const twoEvents = {
    ...soFar,
    events: soFar.events.slice(0, 2),
    scoreSteps: [1, 3, 5, 7],
  };
  const model: Model = {
    ...analysing(undefined),
    prepared: {
      kind: "Analysing",
      opened,
      events: 4,
      lastMeasureOfPiece: undefined,
      soFar: twoEvents,
    },
  };

  it("begins at the step of the score after the last event worked out", () => {
    expect(unworkedLeft(model, placement)).toBe(50);
  });

  it("is nowhere once the analysis is worked out", () => {
    expect(unworkedLeft(init, placement)).toBeUndefined();
  });
});
