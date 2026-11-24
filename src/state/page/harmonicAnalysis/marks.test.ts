import { describe, expect, it } from "vitest";
import { beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { heldHarmony } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import {
  groupHeard,
  groupsAnalysis,
} from "#state/page/harmonicAnalysis/groupsForTest.ts";
import { markRankOf, marksOf } from "#state/page/harmonicAnalysis/marks.ts";
import {
  LAST_EVENT,
  phrasesAnalysis,
} from "#state/page/harmonicAnalysis/phrasesForTest.ts";

describe("marksOf", () => {
  const [mark] = marksOf(
    groupsAnalysis,
    [groupHeard("from-beat-2")],
    () => "MostLikely",
    () => "Plain",
  );

  it("places a mark where the other beginning is", () => {
    expect(mark?.time).toBe(0.25);
  });

  it("says where the group may begin instead and how likely that is", () => {
    expect(mark?.sentence).toBe(
      "This group may begin here instead, at measure 1, beat 2. Nearly as likely.",
    );
  });
});

describe("marksOf, for a form of phrases", () => {
  const pair = beliefsAt(phrasesAnalysis, LAST_EVENT).find(
    (belief) => belief.hypothesis.id === "pair",
  );
  const [mark] = marksOf(
    phrasesAnalysis,
    pair ? [pair] : [],
    () => "Behind",
    () => "Plain",
  );

  it("says which form may begin there instead", () => {
    expect(mark?.sentence).toBe(
      "This phrase group may begin here instead, at measure 1, beat 1. Less likely.",
    );
  });
});

describe("marksOf, for a held harmony", () => {
  const held = {
    ...groupHeard("from-beat-2"),
    hypothesis: {
      id: "held",
      layer: "Harmony" as const,
      label: "C: I throughout",
      claim: "",
      pattern: heldHarmony,
    },
  };
  const [mark] = marksOf(
    groupsAnalysis,
    [held],
    () => "MostLikely",
    () => "Plain",
  );

  it("names the reading by its kind", () => {
    expect(mark?.sentence).toBe(
      "This held harmony may begin here instead, at measure 1, beat 2. Nearly as likely.",
    );
  });
});

describe("markRankOf", () => {
  it("calls another beginning nearly as likely at best", () => {
    expect(markRankOf("MostLikely")).toBe("Close");
  });

  it("keeps a lower rank as it is", () => {
    expect(markRankOf("Behind")).toBe("Behind");
  });
});
