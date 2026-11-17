import { describe, expect, it } from "vitest";
import type {
  Analysis,
  Evidence,
  Revision,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefIn,
  beliefsAt,
  changesAt,
  compareByLikelihood,
  historyOf,
  liveBeliefsAt,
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
    expect(beliefsAt(analysis, 1)[0]?.likelihood).toBe(0.25);
  });

  it("keeps likelihood between 0 and 1", () => {
    const analysis = analysisOf([emerged("chord", 0.8), emerged("chord", 0.8)]);
    expect(beliefsAt(analysis, 0)[0]?.likelihood).toBe(1);
  });

  it("holds a hypothesis live while its weights add up to enough", () => {
    const analysis = analysisOf([emerged("chord", 0.4)]);
    expect(beliefsAt(analysis, 0)[0]?.standing).toBe("Live");
  });

  it("sets a hypothesis aside once its weights add up to very little", () => {
    const analysis = analysisOf([emerged("chord", 0.1)]);
    expect(beliefsAt(analysis, 0)[0]?.standing).toBe("SetAside");
  });

  it("rules a hypothesis out at its closure", () => {
    const analysis = analysisOf([
      emerged("chord", 0.5),
      { hypothesisId: "chord", kind: "Closure", evidence: [] },
    ]);
    expect(beliefsAt(analysis, 0)[0]?.standing).toBe("RuledOut");
  });

  it("takes the standing a revision states over the weights", () => {
    const analysis = analysisOf([
      { ...emerged("chord", 0.1), standing: "Live" },
    ]);
    expect(beliefsAt(analysis, 0)[0]?.standing).toBe("Live");
  });

  it("keeps the fit of the latest revision that states one", () => {
    const analysis = analysisOf(
      [{ ...emerged("chord", 0.5), fit: 2 / 3 }],
      [{ hypothesisId: "chord", kind: "Boundary", evidence: [] }],
    );
    expect(beliefsAt(analysis, 1)[0]?.fit).toBe(2 / 3);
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

describe("beliefIn", () => {
  it("finds the belief in a hypothesis proposed by the event", () => {
    const analysis = analysisOf([emerged("chord", 0.4)]);
    expect(beliefIn(analysis, "chord", 0)?.likelihood).toBe(0.4);
  });

  it("finds nothing for a hypothesis not proposed yet", () => {
    const analysis = analysisOf([], [emerged("chord", 0.4)]);
    expect(beliefIn(analysis, "chord", 0)).toBeUndefined();
  });
});

describe("liveBeliefsAt", () => {
  it("lists the likeliest hypothesis first", () => {
    const analysis = analysisOf([
      emerged("chord", 0.4),
      emerged("numeral", 0.6),
    ]);
    expect(
      liveBeliefsAt(analysis, 0).map((belief) => belief.hypothesis.id),
    ).toEqual(["numeral", "chord"]);
  });

  it("puts the better fit first of two equally likely hypotheses", () => {
    const analysis = analysisOf([
      { ...emerged("chord", 0.5), fit: 1 / 2 },
      { ...emerged("numeral", 0.5), fit: 1 },
    ]);
    expect(
      liveBeliefsAt(analysis, 0).map((belief) => belief.hypothesis.id),
    ).toEqual(["numeral", "chord"]);
  });

  it("leaves out a hypothesis set aside", () => {
    const analysis = analysisOf([
      emerged("chord", 0.4),
      emerged("numeral", 0.1),
    ]);
    expect(
      liveBeliefsAt(analysis, 0).map((belief) => belief.hypothesis.id),
    ).toEqual(["chord"]);
  });
});

describe("changesAt", () => {
  it("gives the likelihood before and after each revision of the event", () => {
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
  it("lists a hypothesis's revisions up to the given event with the likelihood each left it with", () => {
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

describe("in an analysis that works out likelihoods at each event", () => {
  /** An analysis whose second event leaves the chord with a likelihood of a half, 1 behind the best path of its layer. */
  const analysis: Analysis = {
    ...analysisOf(
      [{ ...emerged("chord", 0), standing: "Live" }],
      [{ hypothesisId: "chord", kind: "Weakening", evidence: [] }],
    ),
  };
  const worked: Analysis = {
    ...analysis,
    events: analysis.events.map((event, index) => ({
      ...event,
      likelihoods: new Map([["chord", index === 0 ? 1 : 0.5]]),
      rankings: {
        Harmony: {
          best: [],
          alternatives: [
            {
              id: "chord",
              shortfall: index,
              detour: { keptBefore: 0, own: [], rejoinsAt: 0 },
            },
          ],
          margin: 2,
        },
      },
    })),
  };

  it("takes a hypothesis's likelihood from the event", () => {
    expect(beliefIn(worked, "chord", 1)?.likelihood).toBe(0.5);
  });

  it("takes a hypothesis's shortfall from the ranking of its layer", () => {
    expect(beliefIn(worked, "chord", 1)?.shortfall).toBe(1);
  });

  it("gives a change the likelihood after the event before and after its own event", () => {
    expect(
      changesAt(worked, 1).map(({ before, after }) => [before, after]),
    ).toEqual([[1, 0.5]]);
  });
});

describe("compareByLikelihood", () => {
  const belief = (likelihood: number, shortfall?: number): Belief => ({
    hypothesis: { id: "", layer: "Key", label: "", claim: "" },
    span: { start: 0, end: undefined },
    standing: "Live",
    likelihood,
    shortfall,
    fit: undefined,
    emergedAt: 0,
  });

  it("puts the ranked hypothesis that falls less far behind first, though both are as likely", () => {
    expect(compareByLikelihood(belief(1, 0), belief(1, 1))).toBeLessThan(0);
  });

  it("puts a ranked hypothesis before an unranked one that is as likely", () => {
    expect(compareByLikelihood(belief(0.2, 5), belief(0.2))).toBeLessThan(0);
  });

  it("puts the likelier of a ranked and an unranked hypothesis first", () => {
    expect(compareByLikelihood(belief(1), belief(0.2, 5))).toBeLessThan(0);
  });
});
