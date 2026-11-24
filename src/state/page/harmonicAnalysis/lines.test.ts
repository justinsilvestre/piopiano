import { describe, expect, it } from "vitest";
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import { foldedLanes } from "#state/page/harmonicAnalysis/laneFolds.ts";
import {
  LAST_EVENT,
  phrasesAnalysis,
} from "#state/page/harmonicAnalysis/phrasesForTest.ts";
import { lanes } from "#state/page/harmonicAnalysis/timeline.ts";

function laneOf(layer: Layer) {
  return lanes(phrasesAnalysis, LAST_EVENT, undefined, new Map()).find(
    (lane) => lane.layer === layer,
  );
}

function barOf(layer: Layer, id: string) {
  return laneOf(layer)?.bars.find((bar) => bar.belief.hypothesis.id === id);
}

const phraseBar = (id: string) => barOf("Phrase", id);

describe("lanes, for phrases that make a period", () => {
  describe("on the first line", () => {
    it("draws the first phrase of the way of hearing followed", () => {
      expect(phraseBar("first")?.row).toBe(0);
    });

    it("draws the second phrase of the way of hearing followed", () => {
      expect(phraseBar("second")?.row).toBe(0);
    });

    it("marks the first phrase's later beginning on its bar", () => {
      expect(phraseBar("first")?.marks?.map((mark) => mark.id)).toEqual([
        "first-later",
      ]);
    });

    it("draws no bar for the antecedent over the same music as the first phrase", () => {
      expect(phraseBar("antecedent")).toBeUndefined();
    });

    it("draws no bar for the consequent over the same music as the second phrase", () => {
      expect(phraseBar("consequent")).toBeUndefined();
    });
  });

  describe("on the second line", () => {
    it("draws the period as a bracket", () => {
      expect(phraseBar("period")?.isBracket).toBe(true);
    });

    it("joins the period to the two phrases it takes in", () => {
      expect(phraseBar("period")?.joinedTo).toEqual(["first", "second"]);
    });

    it("draws the period right under the phrases", () => {
      expect(phraseBar("period")?.row).toBe(1);
    });

    it("draws the period from the start of the first phrase to the end of the second", () => {
      const bracket = phraseBar("period");
      expect([bracket?.start, bracket?.end]).toEqual([0, 4]);
    });
  });

  describe("on the third line", () => {
    it("draws the first phrase of the likeliest other division", () => {
      expect(phraseBar("other-first")?.row).toBe(2);
    });

    it("draws the second phrase of the likeliest other division", () => {
      expect(phraseBar("other-second")?.row).toBe(2);
    });
  });

  describe("behind the fold", () => {
    it("draws the form of the other division as a bracket right under it", () => {
      expect(phraseBar("other-pair")?.row).toBe(3);
    });

    it("draws the form that competes with the period below that", () => {
      expect(phraseBar("pair")?.row).toBe(4);
    });

    it("draws the form that competes with the period as a plain bar", () => {
      expect(phraseBar("pair")?.isBracket).toBeUndefined();
    });
  });
});

describe("lanes, for groups of phrases", () => {
  it("draws the groups of the way of hearing followed on the first line", () => {
    expect(["group-1", "group-2"].map((id) => barOf("Group", id)?.row)).toEqual(
      [0, 0],
    );
  });

  it("draws a group that ends elsewhere on the line after them", () => {
    expect(barOf("Group", "other-group")?.row).toBe(1);
  });
});

describe("foldedLanes, for phrases that make a period", () => {
  const folded = (isWindowShort: boolean) =>
    foldedLanes(
      lanes(phrasesAnalysis, LAST_EVENT, undefined, new Map()),
      new Set(),
      isWindowShort ? 2 : 3,
      new Map(),
    ).find((lane) => lane.layer === "Phrase");
  const idsOf = (isWindowShort: boolean) =>
    folded(isWindowShort)?.bars.map((bar) => bar.belief.hypothesis.id);

  it("draws the phrases followed, their form and the likeliest other division", () => {
    expect(idsOf(false)).toEqual([
      "first",
      "second",
      "period",
      "other-first",
      "other-second",
    ]);
  });

  it("counts the bars behind the fold", () => {
    expect(folded(false)?.hiddenCount).toBe(2);
  });

  describe("in a short window", () => {
    it("draws the phrases followed and their form", () => {
      expect(idsOf(true)).toEqual(["first", "second", "period"]);
    });

    it("counts the bars behind the fold", () => {
      expect(folded(true)?.hiddenCount).toBe(4);
    });
  });
});
