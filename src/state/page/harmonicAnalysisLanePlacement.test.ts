import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import {
  bass,
  innerVoice,
  melody,
} from "#state/harmonicAnalysis/patterns/voice.ts";
import { placedInLane } from "#state/page/harmonicAnalysisLanePlacement.ts";

const voice = (id: string, pattern: Pattern): Hypothesis => ({
  id,
  layer: "Voice",
  label: id,
  claim: "",
  pattern,
});

function analysisOf(...hypotheses: readonly Hypothesis[]): Analysis {
  return {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    events: [0, 0.25, 0.5, 0.75].map((onset) => ({
      onset,
      heard: "",
      revisions: [],
    })),
    hypotheses,
  };
}

/** The rows of bars for the hypotheses given, each over the stretch given, by id. */
function rowsOf(
  analysis: Analysis,
  spans: Readonly<Record<string, readonly [start: number, end: number]>>,
): Readonly<Record<string, number>> {
  const shown = analysis.hypotheses.flatMap((hypothesis) => {
    const [start, end] = spans[hypothesis.id] ?? [];
    if (start === undefined) return [];
    const belief: Belief = {
      hypothesis,
      span: { start, end },
      standing: "Live",
      likelihood: 1,
      shortfall: undefined,
      fit: undefined,
      emergedAt: 0,
    };
    return [
      {
        belief,
        isDerived: (hypothesis.dependsOn ?? []).length > 0,
        isTaken: !hypothesis.id.startsWith("rival"),
      },
    ];
  });
  return Object.fromEntries(
    placedInLane(analysis, 3, shown).map((bar) => [
      bar.belief.hypothesis.id,
      bar.row,
    ]),
  );
}

describe("placedInLane, in the voices lane", () => {
  const top = voice("top", melody);
  const middle = voice("middle", innerVoice);
  const low = voice("low", bass);
  const lowRival = voice("lowRival", bass);

  it("keeps the bass in the third row where no inner voice sounds, in a passage that has one", () => {
    const rows = rowsOf(analysisOf(top, middle, low), {
      top: [0, 1],
      low: [0, 0.5],
    });
    expect(rows.low).toBe(2);
  });

  it("puts an inner voice between the melody and the bass", () => {
    const rows = rowsOf(analysisOf(top, middle, low), {
      top: [0, 1],
      middle: [0.5, 1],
      low: [0, 1],
    });
    expect(rows.middle).toBe(1);
  });

  it("puts the bass in the second row in a passage with no inner voice", () => {
    const rows = rowsOf(analysisOf(top, low), { top: [0, 1], low: [0, 1] });
    expect(rows.low).toBe(1);
  });

  it("puts a rival reading of the bass beneath the bass", () => {
    const rows = rowsOf(analysisOf(top, middle, low, lowRival), {
      top: [0, 1],
      low: [0, 1],
      lowRival: [0.5, 1],
    });
    expect(rows.lowRival).toBe(3);
  });
});

describe("placedInLane, in the cadences lane", () => {
  const cadence = (id: string): Hypothesis => ({
    id,
    layer: "Cadence",
    label: id,
    claim: "",
  });
  const passage = {
    ...analysisOf(cadence("early"), cadence("late")),
    measureLength: 0.25,
  };

  it("puts a cadence beneath one that falls within the room its name takes", () => {
    const rows = rowsOf(passage, { early: [0.25, 0.5], late: [0.75, 1] });
    expect(rows.late).toBe(1);
  });

  it("puts a cadence in the row of one that falls well before it", () => {
    const rows = rowsOf(passage, { early: [0, 0.25], late: [0.75, 1] });
    expect(rows.late).toBe(0);
  });
});

describe("placedInLane, in a lane with rivals of the way of hearing followed", () => {
  const key = (id: string, dependsOn: readonly string[] = []): Hypothesis => ({
    id,
    layer: "Key",
    label: id,
    claim: "",
    dependsOn,
  });
  const passage = analysisOf(
    key("rivalKey"),
    key("home"),
    key("change", ["home"]),
  );
  const rows = rowsOf(passage, {
    rivalKey: [0, 1],
    home: [0, 1],
    change: [0, 1],
  });

  it("puts a reading that rests on another of the way of hearing followed directly beneath it", () => {
    expect([rows.home, rows.change]).toEqual([0, 1]);
  });

  it("puts a rival beneath the readings of the way of hearing followed", () => {
    expect(rows.rivalKey).toBe(2);
  });
});
