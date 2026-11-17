import { describe, expect, it } from "vitest";
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import type { Detour } from "#state/harmonicAnalysis/detour.ts";
import {
  bassForTest,
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  Hypothesis,
  SuccessionHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  likelihoodBehind,
  likelihoodsAmong,
} from "#state/harmonicAnalysis/engine/likelihood.ts";
import { majorKey } from "#state/harmonicAnalysis/patterns/key.ts";

const noDetour: Detour = { keptBefore: 0, own: [], rejoinsAt: 0 };

/** A hypothesis of a layer that is not ranked, which needs everything it rests on. */
const needingAll = (
  id: string,
  restsOn: readonly string[],
): SuccessionHypothesis => ({
  kind: "Succession",
  id,
  layer: "Harmony",
  label: "",
  claim: "",
  pattern: majorKey,
  start: 0,
  end: undefined,
  status: "Open",
  fit: 1,
  restsOn,
  reasons: [],
});

/** Keys ranked with one on the best path, one 3 behind it, and one 9 behind it, where a key may fall 6 behind. */
const keys: Ranking = {
  best: [{ id: "key-best", from: 0, to: 1 }],
  alternatives: [
    { id: "key-behind", shortfall: 3, detour: noDetour },
    { id: "key-far-behind", shortfall: 9, detour: noDetour },
  ],
  margin: 6,
};

const basses: Ranking = {
  best: [{ id: "bass-best", from: 0, to: 1 }],
  alternatives: [{ id: "bass-behind", shortfall: 1, detour: noDetour }],
  margin: 2,
};

const likelihoodOf = (id: string, ...others: readonly Hypothesis[]) => {
  const hypotheses = [
    keyForTest("key-best", [0, undefined]),
    keyForTest("key-behind", [0, undefined]),
    keyForTest("key-far-behind", [0, undefined]),
    bassForTest("bass-best", [0, undefined]),
    bassForTest("bass-behind", [0, undefined]),
    ...others,
  ];
  return likelihoodsAmong(new Map(hypotheses.map((each) => [each.id, each])), [
    keys,
    basses,
  ]).get(id);
};

describe("likelihoodsAmong", () => {
  it("finds a hypothesis on the best path of its layer as likely as any", () => {
    expect(likelihoodOf("key-best")).toBe(1);
  });

  it("finds a hypothesis halfway to its layer's margin half as likely", () => {
    expect(likelihoodOf("key-behind")).toBe(0.5);
  });

  it("gives no likelihood to a hypothesis past its layer's margin", () => {
    expect(likelihoodOf("key-far-behind")).toBe(0);
  });

  it("leaves out a hypothesis that is not live", () => {
    expect(
      likelihoodOf("unlikely", {
        ...keyForTest("unlikely", [0, undefined]),
        status: "Unlikely",
      }),
    ).toBeUndefined();
  });

  it("finds a hypothesis that needs all it rests on as likely as the least likely of them", () => {
    expect(
      likelihoodOf(
        "succession",
        needingAll("succession", ["key-best", "key-behind"]),
      ),
    ).toBe(0.5);
  });

  it("finds a hypothesis that needs any one of what it rests on as likely as the likeliest of them", () => {
    expect(
      likelihoodOf(
        "chord",
        chordForTest("chord", [0, undefined], ["bass-best", "bass-behind"]),
      ),
    ).toBe(1);
  });

  it("gives no likelihood to a hypothesis that needs something no longer live", () => {
    const unlikely: Hypothesis = {
      ...keyForTest("unlikely", [0, undefined]),
      status: "Unlikely",
    };
    expect(
      likelihoodOf(
        "succession",
        unlikely,
        needingAll("succession", ["key-best", "unlikely"]),
      ),
    ).toBe(0);
  });

  it("finds a hypothesis that rests on nothing as likely as any", () => {
    expect(likelihoodOf("succession", needingAll("succession", []))).toBe(1);
  });

  it("finds a hypothesis only suggested by what it rests on as likely as any", () => {
    expect(
      likelihoodOf(
        "suggested",
        keyForTest("suggested", [0, undefined], ["key-far-behind"]),
      ),
    ).toBe(1);
  });

  it("follows what a hypothesis rests on through the hypotheses between", () => {
    expect(
      likelihoodOf(
        "outer",
        needingAll("inner", ["key-behind"]),
        needingAll("outer", ["inner"]),
      ),
    ).toBe(0.5);
  });
});

describe("likelihoodBehind", () => {
  it("gives a likelihood in hundredths", () => {
    expect(likelihoodBehind(1, 3)).toBe(0.67);
  });

  it("falls from 1 with no shortfall to 0 at the margin", () => {
    expect(
      [0, 1, 2, 3].map((shortfall) => likelihoodBehind(shortfall, 2)),
    ).toEqual([1, 0.5, 0, 0]);
  });
});

describe("likelihoodsAmong, given likelihoods kept", () => {
  const hypotheses = new Map<string, Hypothesis>([
    ["key-best", keyForTest("key-best", [0, undefined])],
    ["kept", keyForTest("kept", [0, 4])],
    ["resting", needingAll("resting", ["kept"])],
  ]);
  const kept = new Map([["kept", 0.3]]);
  const likelihoods = likelihoodsAmong(hypotheses, [keys], undefined, kept);

  it("gives a kept hypothesis its kept likelihood", () => {
    expect(likelihoods.get("kept")).toBe(0.3);
  });

  it("gives a hypothesis resting on it no more", () => {
    expect(likelihoods.get("resting")).toBe(0.3);
  });
});
