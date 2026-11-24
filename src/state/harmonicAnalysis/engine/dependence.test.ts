import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import {
  groundGroupsOf,
  withoutSupport,
} from "#state/harmonicAnalysis/engine/dependence.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  bassForTest,
  cadentialSixFourForTest,
  cadentialSixFourPassageForTest,
  chordForTest,
  numeralForTest,
  sixFourReadingsPassageForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  CadenceHypothesis,
  Hypothesis,
  TonicizationHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { Revision } from "#state/harmonicAnalysis/engine/revision.ts";
import { perfectAuthenticCadence } from "#state/harmonicAnalysis/patterns/cadence.ts";
import { tonicization } from "#state/harmonicAnalysis/patterns/numeral.ts";

const snapshots = analyse(observe(steps.slice(0, 13)));
const latest = snapshots.at(-1)?.hypotheses ?? new Map<string, Hypothesis>();

/** The ids of the hypotheses that fall once one of the latest becomes unlikely. */
function fallenIdsWithUnlikely(id: string): readonly string[] {
  const hypothesis = latest.get(id);
  if (hypothesis === undefined) throw new Error(`No hypothesis ${id}`);
  const hypotheses = new Revision(latest);
  hypotheses.set(id, { ...hypothesis, status: "Unlikely" });
  return withoutSupport(hypotheses, new Map([[id, hypothesis]])).map(
    (each) => each.id,
  );
}

describe("withoutSupport", () => {
  it("makes a numeral unlikely whose key is unlikely", () => {
    expect(fallenIdsWithUnlikely("key:0:C")).toContain("numeral:chord:0:C:C");
  });

  describe("for a key live but not heard where its numeral begins", () => {
    /** The ids that fall once the key moved so that it is heard only from the given event. */
    function fallenIdsWithKeyHeardFrom(event: number): readonly string[] {
      const key = latest.get("key:0:C");
      return withoutSupport(
        new Revision(latest),
        new Map([["key:0:C", key]]),
        (built) => built.start >= event,
      ).map((each) => each.id);
    }

    it("makes the numeral unlikely", () => {
      expect(fallenIdsWithKeyHeardFrom(1)).toContain("numeral:chord:0:C:C");
    });

    it("keeps the numeral where the key is heard", () => {
      expect(fallenIdsWithKeyHeardFrom(0)).toEqual([]);
    });
  });

  it("keeps a key whose suggesting chord is unlikely", () => {
    expect(fallenIdsWithUnlikely("chord:0:C")).not.toContain("key:0:C");
  });

  it("finds nothing to make unlikely while everything they rest on holds", () => {
    const everything = new Map(latest);
    expect(withoutSupport(new Revision(latest), everything)).toEqual([]);
  });

  describe("for a chord resting on a bass reading and on the chord before it", () => {
    /** The ids that fall once the chord before becomes unlikely, while the bass reading holds. */
    function fallenIdsWithPredecessorUnlikely(): readonly string[] {
      const before = chordForTest("before", [0, 2]);
      const hypotheses = new Revision(
        new Map<string, Hypothesis>([
          ["bass", bassForTest("bass", [2, undefined])],
          ["before", before],
          ["after", chordForTest("after", [2, undefined], ["bass", "before"])],
        ]),
      );
      hypotheses.set("before", { ...before, status: "Unlikely" });
      return withoutSupport(hypotheses, new Map([["before", before]])).map(
        (each) => each.id,
      );
    }

    it("makes the chord unlikely once the chord before it is", () => {
      expect(fallenIdsWithPredecessorUnlikely()).toEqual(["after"]);
    });
  });

  describe("for a cadential six-four with two rival resolutions", () => {
    /** The ids that fall once the given hypotheses of the passage become unlikely. */
    function fallenIdsWithUnlikelyInPassage(
      ids: readonly string[],
    ): readonly string[] {
      const passage = new Map(
        cadentialSixFourPassageForTest().map((each) => [each.id, each]),
      );
      const hypotheses = new Revision(passage);
      for (const id of ids) {
        const hypothesis = passage.get(id);
        if (hypothesis !== undefined)
          hypotheses.set(id, { ...hypothesis, status: "Unlikely" });
      }
      return withoutSupport(
        hypotheses,
        new Map(ids.map((id) => [id, passage.get(id)])),
      ).map((each) => each.id);
    }

    it("keeps it once one resolution becomes unlikely", () => {
      expect(fallenIdsWithUnlikelyInPassage(["dominant"])).not.toContain(
        "cadential",
      );
    });

    it("makes it unlikely once every resolution is", () => {
      expect(
        fallenIdsWithUnlikelyInPassage(["dominant", "dominant-seventh"]),
      ).toContain("cadential");
    });

    it("makes it unlikely once its six-four is", () => {
      expect(fallenIdsWithUnlikelyInPassage(["six-four"])).toContain(
        "cadential",
      );
    });
  });

  describe("for a cadential six-four over two readings of its six-four", () => {
    /** The hypotheses that fall once the given readings of the six-four close. */
    function fallenWithClosed(ids: readonly string[]): readonly Hypothesis[] {
      const passage = new Map(
        sixFourReadingsPassageForTest().map((each) => [each.id, each]),
      );
      const hypotheses = new Revision(passage);
      for (const id of ids) {
        const hypothesis = passage.get(id);
        if (hypothesis !== undefined)
          hypotheses.set(id, { ...hypothesis, status: "Closed" });
      }
      return withoutSupport(
        hypotheses,
        new Map(ids.map((id) => [id, passage.get(id)])),
      );
    }

    it("keeps it while one reading is live", () => {
      expect(fallenWithClosed(["six-four"]).map((each) => each.id)).toEqual([]);
    });

    it("closes it once every reading closes", () => {
      expect(
        fallenWithClosed(["six-four", "six-four-other"]).find(
          (each) => each.id === "cadential",
        )?.status,
      ).toBe("Closed");
    });
  });
});

describe("groundGroupsOf", () => {
  it("lets a tonicization rest on any one of the rival readings of its goal", () => {
    const grounds = [
      numeralForTest("applied", [0, 2]),
      numeralForTest("goal", [2, 3]),
      numeralForTest("goal-other", [2, 4]),
    ];
    const tonicized: TonicizationHypothesis = {
      ...numeralForTest("tonicization", [0, 3]),
      kind: "Tonicization",
      layer: "Key",
      pattern: tonicization,
      restsOn: grounds.map((each) => each.id),
      degree: 1,
    };
    expect(
      groundGroupsOf(tonicized, grounds).map((group) =>
        group.map((each) => each.id),
      ),
    ).toEqual([["applied"], ["goal", "goal-other"]]);
  });

  it("lets a cadence rest on any one of the rival readings of the chord before its goal", () => {
    const grounds = [
      numeralForTest("dominant", [0, 2]),
      numeralForTest("dominant-later", [1, 2]),
      numeralForTest("goal", [2, 3]),
    ];
    const cadence: CadenceHypothesis = {
      ...numeralForTest("cadence", [2, 3]),
      kind: "Cadence",
      layer: "Cadence",
      pattern: perfectAuthenticCadence,
      restsOn: grounds.map((each) => each.id),
      cadence: "Authentic",
      goalStart: 2,
      goalEnd: 3,
    };
    expect(
      groundGroupsOf(cadence, grounds).map((group) =>
        group.map((each) => each.id),
      ),
    ).toEqual([["dominant", "dominant-later"], ["goal"]]);
  });

  describe("for a cadential six-four", () => {
    /** The groups of ids of a cadential six-four from event 0 over the given numerals. */
    function groupIdsOver(grounds: readonly Hypothesis[]) {
      const cadential = cadentialSixFourForTest(
        "cadential",
        [0, 4],
        grounds.map((each) => each.id),
      );
      return groundGroupsOf(cadential, grounds).map((group) =>
        group.map((each) => each.id),
      );
    }

    const spanning = {
      ...numeralForTest("spanning", [0, 4]),
      numeral: { kind: "Diatonic", degree: 5, text: "V" },
    } as const;

    it("puts a dominant heard from the six-four on in both groups", () => {
      expect(groupIdsOver([spanning])).toEqual([["spanning"], ["spanning"]]);
    });

    it("groups the readings of the six-four apart from the dominants that resolve it", () => {
      expect(
        groupIdsOver([
          numeralForTest("six-four", [0, 2]),
          numeralForTest("dominant", [2, 4]),
          spanning,
        ]),
      ).toEqual([
        ["six-four", "spanning"],
        ["dominant", "spanning"],
      ]);
    });
  });
});
