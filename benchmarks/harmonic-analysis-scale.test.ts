/**
 * How long the harmonic analysis page's calculations take on an analysis the size of the longest built-in piece:
 * the hand-written analysis of eight measures, repeated end to end to 736 measures.
 */
import { describe, expect, it } from "vitest";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina.ts";
import { readingsAt } from "#state/harmonicAnalysis/reading.ts";
import { choices } from "#state/page/harmonicAnalysisReadings.ts";
import {
  stretchAround,
  timeSpanOf,
} from "#state/page/harmonicAnalysisStretch.ts";
import { lanes } from "#state/page/harmonicAnalysisTimeline.ts";
import { repeated } from "./repeated-analysis.ts";

const COPIES = 92;
const LIMIT_MS = 50;
/** The first use of an analysis happens once for a piece, not at every note, and takes about 30 ms on an idle machine. */
const FIRST_USE_LIMIT_MS = 200;
const RUNS = 7;

type Calculation = (analysis: Analysis, lastEvent: number) => unknown;

/**
 * How long a calculation takes, in milliseconds: the quickest of several goes, each on an analysis of its own,
 * so that a pause of the machine does not count. Unless the calculation is the first use itself,
 * the analysis has been used once before, as it has on the page once a piece is open.
 */
function quickest(calculate: Calculation, isFirstUse = false): number {
  const times = Array.from({ length: RUNS }, () => {
    const analysis = repeated(clementiSonatina, COPIES);
    const lastEvent = analysis.events.length - 1;
    if (!isFirstUse) beliefsAt(analysis, 0);
    const started = performance.now();
    calculate(analysis, lastEvent);
    return performance.now() - started;
  });
  return Math.min(...times);
}

/** The stretch the page draws with the cursor on the last event. */
function lastStretch(analysis: Analysis) {
  const count = analysis.measures.length;
  return timeSpanOf(analysis.measures, stretchAround(count - 1, count));
}

describe("the analysis page's calculations at the last event of 736 measures", () => {
  it("covers 4,876 events and 4,692 readings", () => {
    const { events, hypotheses } = repeated(clementiSonatina, COPIES);
    expect([events.length, hypotheses.length]).toEqual([4876, 4692]);
  });

  it("goes through the revisions once, when a piece is opened, in under 200 ms", () => {
    expect(quickest(beliefsAt, true)).toBeLessThan(FIRST_USE_LIMIT_MS);
  });

  it("works out what is believed in under 50 ms", () => {
    expect(quickest(beliefsAt)).toBeLessThan(LIMIT_MS);
  });

  it("works out the readings in under 50 ms", () => {
    expect(quickest(readingsAt)).toBeLessThan(LIMIT_MS);
  });

  it("works out the choices of reading in under 50 ms", () => {
    expect(
      quickest((analysis, lastEvent) =>
        choices(analysis, lastEvent, { kind: "Everything" }),
      ),
    ).toBeLessThan(LIMIT_MS);
  });

  it("works out the bars of the stretch in view in under 50 ms", () => {
    expect(
      quickest((analysis, lastEvent) =>
        lanes(
          analysis,
          { eventIndex: lastEvent, span: lastStretch(analysis) },
          undefined,
        ),
      ),
    ).toBeLessThan(LIMIT_MS);
  });
});
