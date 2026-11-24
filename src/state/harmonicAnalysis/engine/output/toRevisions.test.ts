import { describe, expect, it } from "vitest";
import type {
  Change,
  HypothesisChangeKind,
} from "#state/harmonicAnalysis/engine/changes.ts";
import {
  bassForTest,
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Held,
  revisionsOf,
} from "#state/harmonicAnalysis/engine/output/toRevisions.ts";

const change = (hypothesisId: string, kind: HypothesisChangeKind): Change => ({
  hypothesisId,
  kind,
  reasons: [],
});

function held(
  hypotheses: readonly Hypothesis[],
  changes: readonly Change[] = [],
  likelihoods: Readonly<Record<string, number>> = {},
): Held {
  return {
    hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
    changes,
    likelihoods: new Map(Object.entries(likelihoods)),
  };
}

const bass = bassForTest("bass", [0, undefined]);
const chord = chordForTest("chord", [0, undefined]);
const key = keyForTest("key", [0, undefined]);
const everything = [bass, chord, key];
const shownIds = new Set(everything.map((each) => each.id));
const onsetOf = (eventIndex: number) => eventIndex / 4;

function idsRevised(
  after: Held,
  before: Held | undefined = undefined,
): readonly string[] {
  return revisionsOf(after, before, shownIds, onsetOf).map(
    (revision) => `${revision.hypothesisId} ${revision.kind}`,
  );
}

describe("revisionsOf", () => {
  it("states the hypothesis's span in whole notes", () => {
    const ended = { ...chord, end: 2 };
    const after = held([ended], [change("chord", "Bounded")]);
    expect(revisionsOf(after, undefined, shownIds, onsetOf)[0]?.span).toEqual({
      start: 0,
      end: 0.5,
    });
  });

  it("leaves out a change to a hypothesis that is not shown", () => {
    const after = held(everything, [change("chord", "Opened")]);
    expect(revisionsOf(after, undefined, new Set(), onsetOf)).toEqual([]);
  });

  it("puts a new chord before a new key, and a new bass after both", () => {
    const after = held(everything, [
      change("bass", "Opened"),
      change("key", "Opened"),
      change("chord", "Opened"),
    ]);
    expect(idsRevised(after)).toEqual([
      "chord Emergence",
      "key Emergence",
      "bass Emergence",
    ]);
  });

  it("puts what is new before what only became likelier", () => {
    const after = held(
      everything,
      [change("chord", "Strengthened"), change("key", "Opened")],
      { chord: 1 },
    );
    const before = held(everything, [], { chord: 0.8 });
    expect(idsRevised(after, before)).toEqual([
      "key Emergence",
      "chord Strengthening",
    ]);
  });

  it("counts a hypothesis that became much likelier as news", () => {
    const after = held(
      everything,
      [change("bass", "Opened"), change("key", "Strengthened")],
      { key: 1 },
    );
    const before = held(everything, [], { key: 0.2 });
    expect(idsRevised(after, before)).toEqual([
      "key Strengthening",
      "bass Emergence",
    ]);
  });

  it("puts an ending last", () => {
    const after = held(everything, [
      change("chord", "Bounded"),
      change("bass", "FitRaised"),
    ]);
    expect(idsRevised(after)).toEqual(["bass FitGain", "chord Boundary"]);
  });

  describe("when a hypothesis's fit hardly moves", () => {
    const before = held([{ ...key, fit: 0.98 }]);
    const after = held([{ ...key, fit: 0.981 }], [change("key", "FitRaised")]);

    it("leaves the change out", () => {
      expect(idsRevised(after, before)).toEqual([]);
    });
  });

  describe("when a hypothesis's fit moves", () => {
    const before = held([{ ...key, fit: 0.98 }]);
    const after = held([{ ...key, fit: 0.96 }], [change("key", "FitLowered")]);

    it("keeps the change", () => {
      expect(idsRevised(after, before)).toEqual(["key FitLoss"]);
    });
  });
});
