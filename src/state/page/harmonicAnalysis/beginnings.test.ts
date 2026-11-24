import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  at,
  because,
  emerged,
  heard,
} from "#state/harmonicAnalysis/authoring.ts";
import { type Belief, beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import {
  cadentialSixFour,
  heldHarmony,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import {
  otherBeginningsOf,
  sameReadingFinder,
  withBeginningsMerged,
  withFollowedGroupsOnOneLine,
} from "#state/page/harmonicAnalysis/beginnings.ts";
import { withClosedEnds } from "#state/page/harmonicAnalysis/closedGroups.ts";
import {
  groupHeard,
  groupsAnalysis,
  groupsShown,
} from "#state/page/harmonicAnalysis/groupsForTest.ts";

describe("withBeginningsMerged", () => {
  const merged = (chosenId?: string) =>
    withBeginningsMerged(groupsAnalysis, 0, groupsShown(), chosenId);
  const idsOf = (chosenId?: string) =>
    merged(chosenId).map((bar) => bar.belief.hypothesis.id);
  const barOf = (id: string, chosenId?: string) =>
    merged(chosenId).find((bar) => bar.belief.hypothesis.id === id);

  it("draws groups of one kind that end at the same place as one bar, from the likeliest beginning", () => {
    expect(idsOf()).toEqual(["from-beat-1", "to-the-pac"]);
  });

  it("gives that bar the other beginnings, from the earliest", () => {
    expect(
      barOf("from-beat-1")?.beginnings?.map((each) => each.hypothesis.id),
    ).toEqual(["from-beat-2", "from-beat-3"]);
  });

  it("keeps a group that ends somewhere else as a bar of its own", () => {
    expect(barOf("to-the-pac")?.beginnings).toBeUndefined();
  });

  describe("with another beginning chosen", () => {
    it("draws its bar beneath the bar it belongs to", () => {
      expect(barOf("from-beat-2", "from-beat-2")?.beneath).toBe("from-beat-1");
    });

    it("leaves it out of that bar's other beginnings", () => {
      expect(
        barOf("from-beat-1", "from-beat-2")?.beginnings?.map(
          (each) => each.hypothesis.id,
        ),
      ).toEqual(["from-beat-3"]);
    });
  });
});

describe("sameReadingFinder", () => {
  const isSame = sameReadingFinder(groupsAnalysis, 0);

  it("finds two groups closed by the same cadence the same group", () => {
    expect(isSame(groupHeard("from-beat-1"), groupHeard("from-beat-2"))).toBe(
      true,
    );
  });

  it("finds groups closed by cadences that end apart different groups", () => {
    expect(isSame(groupHeard("from-beat-1"), groupHeard("to-the-pac"))).toBe(
      false,
    );
  });

  it("finds a group's own reading no other beginning of it", () => {
    expect(isSame(groupHeard("from-beat-1"), groupHeard("from-beat-1"))).toBe(
      false,
    );
  });
});

describe("otherBeginningsOf", () => {
  const beginnings = () =>
    otherBeginningsOf(groupsAnalysis, 0, groupHeard("from-beat-1"));

  it("lists where else the group may begin, leaving out beginnings far less likely", () => {
    expect(beginnings().map(({ place }) => place)).toEqual([
      "Measure 1, beat 2",
    ]);
  });

  it("says how likely each is, nearly as likely at best", () => {
    expect(beginnings()[0]?.word).toBe("Nearly as likely");
  });
});

/** A group closed by the perfect authentic cadence on beat 2, and the next group, which begins on that cadence's chord and goes on to the half cadence. */
describe("withFollowedGroupsOnOneLine", () => {
  const byId = (id: string) =>
    groupsAnalysis.hypotheses.find((each) => each.id === id) as Hypothesis;
  const next: Hypothesis = {
    ...byId("to-the-pac"),
    id: "next",
    dependsOn: ["hc"],
  };
  const proposed = (id: string, start: number, end: number | undefined) =>
    emerged(id, { start, end }, because("Continuity", 0.6, ""));
  const passage: Analysis = {
    ...groupsAnalysis,
    hypotheses: [byId("hc"), byId("pac"), byId("to-the-pac"), next],
    events: [
      heard(
        at(1, 4),
        "",
        proposed("hc", at(1, 4), 1),
        proposed("pac", at(1, 2), at(1, 3)),
        proposed("to-the-pac", 0, at(1, 4)),
        proposed("next", at(1, 2), undefined),
      ),
    ],
  };
  const bars = () =>
    withFollowedGroupsOnOneLine(
      passage,
      0,
      withClosedEnds(
        passage,
        0,
        beliefsAt(passage, 0)
          .filter(({ hypothesis }) => hypothesis.layer === "Group")
          .map((belief) => ({ belief, isDerived: false })),
      ),
    );
  const barOf = (id: string) =>
    bars().find((bar) => bar.belief.hypothesis.id === id);

  it("puts the groups of the way of hearing followed on the first line", () => {
    expect(bars().every((bar) => bar.line === 1)).toBe(true);
  });

  it("draws the group that begins on the chord closing the one before from that one's end", () => {
    expect(barOf("next")?.belief.span.start).toBe(at(1, 3));
  });

  it("draws the group before up to the end of its cadence", () => {
    expect(barOf("to-the-pac")?.belief.span.end).toBe(at(1, 3));
  });
});

/**
 * C, F/C and C again in C major, heard as one held harmony from the first chord and from the second, and the six-four of the second chord heard as
 * a cadential six-four from its own beat and from the beat before. F/C is also offered from the first beat, behind C, and read as IV⁶₄ there too.
 */
describe("sameReadingFinder in the numerals row", () => {
  const reading = (
    id: string,
    layer: Hypothesis["layer"],
    dependsOn: readonly string[],
    pattern?: Pattern,
  ): Hypothesis => ({
    id,
    layer,
    label: id.replace(/ (from .*|again|behind)$/u, ""),
    claim: "",
    dependsOn,
    ...(pattern === undefined ? {} : { pattern }),
  });
  const passage: Analysis = {
    ...groupsAnalysis,
    hypotheses: [
      reading("C major", "Key", []),
      reading("C", "Harmony", []),
      reading("F/C", "Harmony", []),
      reading("F/C behind", "Harmony", ["C"]),
      reading("C again", "Harmony", []),
      reading("C: I", "Function", ["C", "C major"]),
      reading("C: IV⁶₄", "Function", ["F/C", "C major"]),
      reading("C: IV⁶₄ behind", "Function", ["F/C behind", "C major"]),
      reading(
        "C: I throughout from beat 1",
        "Harmony",
        ["C", "F/C", "C again"],
        heldHarmony,
      ),
      reading(
        "C: I throughout from beat 2",
        "Harmony",
        ["F/C", "C again"],
        heldHarmony,
      ),
      reading(
        "Cad⁶₄ from beat 1",
        "Function",
        ["C: I", "C: IV⁶₄"],
        cadentialSixFour,
      ),
      reading("Cad⁶₄ from beat 2", "Function", ["C: IV⁶₄"], cadentialSixFour),
    ],
    events: [
      heard(
        at(1, 3),
        "",
        ...(
          [
            ["C major", 0, undefined],
            ["C", 0, at(1, 2)],
            ["F/C", at(1, 2), at(1, 3)],
            ["F/C behind", 0, at(1, 3)],
            ["C again", at(1, 3), at(1, 4)],
            ["C: I", 0, at(1, 2)],
            ["C: IV⁶₄", at(1, 2), at(1, 3)],
            ["C: IV⁶₄ behind", 0, at(1, 3)],
            ["C: I throughout from beat 1", 0, at(1, 4)],
            ["C: I throughout from beat 2", at(1, 2), at(1, 4)],
            ["Cad⁶₄ from beat 1", 0, at(1, 4)],
            ["Cad⁶₄ from beat 2", at(1, 2), at(1, 4)],
          ] as const
        ).map(([id, start, end]) =>
          emerged(id, { start, end }, because("Continuity", 0.5, "")),
        ),
      ),
    ],
  };
  const isSame = (one: string, other: string) => {
    const of = (id: string) =>
      beliefsAt(passage, 0).find(
        ({ hypothesis }) => hypothesis.id === id,
      ) as Belief;
    return sameReadingFinder(passage, 0)(of(one), of(other));
  };

  it("finds a held harmony from two beginnings the same harmony", () => {
    expect(
      isSame("C: I throughout from beat 1", "C: I throughout from beat 2"),
    ).toBe(true);
  });

  it("finds a cadential six-four from two beginnings the same reading", () => {
    expect(isSame("Cad⁶₄ from beat 1", "Cad⁶₄ from beat 2")).toBe(true);
  });

  it("finds numerals of the same name over different chords different readings", () => {
    expect(isSame("C: IV⁶₄", "C: IV⁶₄ behind")).toBe(false);
  });
});
