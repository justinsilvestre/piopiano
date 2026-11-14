import { describe, expect, it } from "vitest";
import type {
  Analysis,
  Evidence,
  Revision,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  beliefsAt,
  changesAt,
  historyOf,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";

const because = (weight: number): Evidence => ({
  kind: "Weighed",
  rule: "Continuity",
  weight,
  note: "",
});

const emerged = (hypothesisId: string, weight: number): Revision => ({
  hypothesisId,
  kind: "Emergence",
  span: { start: 0, end: undefined },
  evidence: [because(weight)],
});

function analysisOf(...revisionsByEvent: readonly Revision[][]): Analysis {
  return {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: revisionsByEvent.length * 0.25,
    events: revisionsByEvent.map((revisions, index) => ({
      onset: index * 0.25,
      heard: "",
      revisions,
    })),
    hypotheses: [
      { id: "chord", layer: "Harmony", label: "C", claim: "" },
      {
        id: "numeral",
        layer: "Function",
        label: "I",
        claim: "",
        sharesSpanWith: "chord",
      },
    ],
  };
}

describe("beliefsAt", () => {
  it("leaves out a hypothesis that has not emerged yet", () => {
    const analysis = analysisOf([], [emerged("chord", 0.4)]);
    expect(beliefsAt(analysis, 0)).toEqual([]);
  });

  it("includes a hypothesis from the event at which it emerges", () => {
    const analysis = analysisOf([], [emerged("chord", 0.4)]);
    expect(beliefsAt(analysis, 1).map((belief) => belief.emergedAt)).toEqual([
      1,
    ]);
  });

  it("adds up the weights of all the evidence so far", () => {
    const analysis = analysisOf(
      [emerged("chord", 0.5)],
      [
        {
          hypothesisId: "chord",
          kind: "Weakening",
          evidence: [because(-0.25)],
        },
      ],
    );
    expect(beliefsAt(analysis, 1)[0]?.support).toBe(0.25);
  });

  it("keeps support between 0 and 1", () => {
    const analysis = analysisOf([emerged("chord", 0.8), emerged("chord", 0.8)]);
    expect(beliefsAt(analysis, 0)[0]?.support).toBe(1);
  });

  it("takes the span of the latest revision that sets one", () => {
    const analysis = analysisOf(
      [emerged("chord", 0.5)],
      [
        {
          hypothesisId: "chord",
          kind: "Boundary",
          span: { start: 0, end: 0.25 },
          evidence: [],
        },
      ],
    );
    expect(beliefsAt(analysis, 1)[0]?.span).toEqual({ start: 0, end: 0.25 });
  });

  it("gives a hypothesis the span of the one it shares a span with", () => {
    const analysis = analysisOf([
      emerged("chord", 0.5),
      { hypothesisId: "numeral", kind: "Emergence", evidence: [because(0.3)] },
    ]);
    expect(beliefsAt(analysis, 0)[1]?.span).toEqual({
      start: 0,
      end: undefined,
    });
  });
});

describe("changesAt", () => {
  it("gives the support before and after each revision of the event", () => {
    const analysis = analysisOf(
      [emerged("chord", 0.5)],
      [
        {
          hypothesisId: "chord",
          kind: "Strengthening",
          evidence: [because(0.25)],
        },
      ],
    );
    expect(
      changesAt(analysis, 1).map(({ before, after }) => [before, after]),
    ).toEqual([[0.5, 0.75]]);
  });
});

describe("historyOf", () => {
  it("lists a hypothesis's revisions up to the given event with the support each left it with", () => {
    const analysis = analysisOf(
      [emerged("chord", 0.5)],
      [],
      [
        {
          hypothesisId: "chord",
          kind: "Weakening",
          evidence: [because(-0.25)],
        },
      ],
      [emerged("chord", 0.5)],
    );
    expect(
      historyOf(analysis, "chord", 2).map(({ eventIndex, after }) => [
        eventIndex,
        after,
      ]),
    ).toEqual([
      [0, 0.5],
      [2, 0.25],
    ]);
  });
});

describe("spanUntil", () => {
  it("ends a span that is still going on at the given time", () => {
    expect(spanUntil({ start: 0, end: undefined }, 0.5)).toEqual({
      start: 0,
      end: 0.5,
    });
  });

  it("leaves a span that has ended as it is", () => {
    expect(spanUntil({ start: 0, end: 0.25 }, 0.5)).toEqual({
      start: 0,
      end: 0.25,
    });
  });
});
