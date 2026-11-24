import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
  numeralForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis as EngineHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  deltaOf,
  describedForTest,
  rankingDeltaOf,
  recordOf,
  segment,
} from "#state/harmonicAnalysis/record/analysisDeltaForTest.ts";

const a = segment("a", 0, 1);
const b = segment("b", 1, 2);
const c = segment("c", 2, 3);
const d = segment("d", 2, 4);

/** A best path of keys that grows by one segment at each of three events, then changes its last segment. */
const growing = () =>
  recordOf(
    deltaOf({ rankings: { Key: rankingDeltaOf(0, a) } }),
    deltaOf({ rankings: { Key: rankingDeltaOf(1, b) } }),
    deltaOf({ rankings: { Key: rankingDeltaOf(2, c) } }),
    deltaOf({ rankings: { Key: rankingDeltaOf(2, d) } }),
  );

describe("AnalysisRecord", () => {
  describe("engineRankingsAt", () => {
    it("puts a best path back together from the segments each event kept", () => {
      expect(growing().engineRankingsAt(3).Key?.best).toEqual([a, b, d]);
    });

    it("puts an earlier best path back together after a later one", () => {
      const record = growing();
      record.engineRankingsAt(3);
      expect(record.engineRankingsAt(2).Key?.best).toEqual([a, b, c]);
    });

    it("gives no ranking for a kind the event does not rank", () => {
      expect(growing().engineRankingsAt(1).Chord).toBeUndefined();
    });
  });

  describe("rankingsAt", () => {
    const record = () =>
      recordOf(
        deltaOf({
          described: [describedForTest("a")],
          rankings: { Key: rankingDeltaOf(0, a, b) },
        }),
        deltaOf({ described: [describedForTest("b")] }),
      );

    it("leaves out a hypothesis not shown by the event", () => {
      expect(record().rankingsAt(0).Key?.best).toEqual([a]);
    });

    it("names each ranking by the screen's layer", () => {
      const chords = recordOf(
        deltaOf({ rankings: { Chord: rankingDeltaOf(0) } }),
      );
      expect(Object.keys(chords.rankingsAt(0))).toEqual(["Harmony"]);
    });
  });

  describe("describedAt", () => {
    const record = () =>
      recordOf(
        deltaOf({ described: [describedForTest("a", "Melody", "C")] }),
        deltaOf({ described: [describedForTest("a", "Melody", "C E")] }),
      );

    it("describes a hypothesis as it stood after an earlier event", () => {
      expect(record().describedAt("a", 0)?.label).toBe("C");
    });

    it("describes nothing before the hypothesis is described", () => {
      const later = recordOf(
        deltaOf(),
        deltaOf({ described: [describedForTest("a")] }),
      );
      expect(later.describedAt("a", 0)).toBeUndefined();
    });
  });

  describe("idsShownBy", () => {
    it("lists the hypotheses described by the event, in the order they were", () => {
      const record = recordOf(
        deltaOf({ described: [describedForTest("b"), describedForTest("a")] }),
        deltaOf({ described: [describedForTest("c")] }),
      );
      expect([...record.idsShownBy(0)]).toEqual(["b", "a"]);
    });
  });

  describe("resting", () => {
    /** b rests on a from the first event and c from the second, until b stops resting on it at the third. */
    const record = () =>
      recordOf(
        deltaOf({
          described: ["a", "b"].map((id) => describedForTest(id)),
          resting: [["b", ["a"]]],
        }),
        deltaOf({
          described: [describedForTest("c")],
          resting: [["c", ["a"]]],
        }),
        deltaOf({ resting: [["b", undefined]] }),
      );

    it("gives what a hypothesis rests on after an event", () => {
      expect(record().groundIdsAt("b", 1)).toEqual(["a"]);
    });

    it("gives nothing once the hypothesis no longer rests on anything", () => {
      expect(record().groundIdsAt("b", 2)).toEqual([]);
    });

    it("gives the hypotheses resting on one, in the order they were described", () => {
      expect(record().dependentIdsAt("a", 1)).toEqual(["b", "c"]);
    });

    it("leaves out a hypothesis that has stopped resting on one", () => {
      expect(record().dependentIdsAt("a", 2)).toEqual(["c"]);
    });

    it("leaves out a hypothesis that comes to rest on one after the event", () => {
      expect(record().dependentIdsAt("a", 0)).toEqual(["b"]);
    });
  });

  describe("rivalIdsBy", () => {
    const record = () =>
      recordOf(
        deltaOf({ rivals: [["a", "b"]] }),
        deltaOf({ rivals: [["c", "a"]] }),
      );

    it("gives a rival to the second hypothesis of a pair", () => {
      expect(record().rivalIdsBy("b", 1)).toEqual(["a"]);
    });

    it("gives a rival to the first hypothesis of a pair", () => {
      expect(record().rivalIdsBy("a", 1)).toEqual(["b", "c"]);
    });

    it("leaves out a pair found after the event", () => {
      expect(record().rivalIdsBy("a", 0)).toEqual(["b"]);
    });
  });

  describe("rivalIdsBy, for a hypothesis of the Function layer", () => {
    it("finds a numeral of the same layer live over the same music", () => {
      const record = numeralsOf([open("a"), open("b")]);
      expect(record.rivalIdsBy("a", 0)).toEqual(["b"]);
    });

    it("leaves out a numeral whose span does not overlap", () => {
      const record = numeralsOf([
        numeralForTest("a", [0, 1]),
        numeralForTest("b", [1, undefined]),
      ]);
      expect(record.rivalIdsBy("a", 0)).toEqual([]);
    });

    it("leaves out a numeral that is not live", () => {
      const record = numeralsOf([open("a"), closed("b")]);
      expect(record.rivalIdsBy("a", 0)).toEqual([]);
    });

    it("leaves out a rival while the given numeral is not live", () => {
      const record = numeralsOf([closed("a"), open("b")]);
      expect(record.rivalIdsBy("a", 0)).toEqual([]);
    });

    it("keeps a rival after it stops being live", () => {
      const record = numeralsOf([open("a"), open("b")], [closed("b")]);
      expect(record.rivalIdsBy("a", 1)).toEqual(["b"]);
    });

    it("leaves out a numeral that competes only after the event", () => {
      const record = numeralsOf([open("a"), closed("b")], [open("b")]);
      expect(record.rivalIdsBy("a", 0)).toEqual([]);
    });

    it("finds a rival that competes after an event asked about before", () => {
      const record = numeralsOf([open("a"), closed("b")], [open("b")]);
      record.rivalIdsBy("a", 0);
      expect(record.rivalIdsBy("a", 1)).toEqual(["b"]);
    });

    it("leaves out a rival found after the event, though asked about after a later one", () => {
      const record = numeralsOf([open("a"), closed("b")], [open("b")]);
      record.rivalIdsBy("a", 1);
      expect(record.rivalIdsBy("a", 0)).toEqual([]);
    });

    it("leaves out a rival not shown by the event", () => {
      const record = recordOf(
        deltaOf({
          described: [describedForTest("a", "Function")],
          held: held(entriesOf([open("a"), open("b")])),
        }),
        deltaOf({ described: [describedForTest("b", "Function")] }),
      );
      expect(record.rivalIdsBy("a", 0)).toEqual([]);
    });

    it("finds a rival once both are shown, though it competed before", () => {
      const record = recordOf(
        deltaOf({
          described: [describedForTest("a", "Function")],
          held: held(entriesOf([open("a"), open("b")])),
        }),
        deltaOf({ held: held(entriesOf([closed("b")])) }),
        deltaOf({ described: [describedForTest("b", "Function")] }),
      );
      expect(record.rivalIdsBy("a", 2)).toEqual(["b"]);
    });

    it("leaves out a numeral that rests on the given one through another", () => {
      const record = numeralsOf([
        open("a"),
        chordForTest("chord", [0, undefined], ["a"]),
        numeralForTest("b", [0, undefined], ["chord"]),
      ]);
      expect(record.rivalIdsBy("a", 0)).toEqual([]);
    });

    it("finds a rival once what rests on the given one no longer does", () => {
      const record = numeralsOf(
        [
          open("a"),
          chordForTest("chord", [0, undefined], ["a"]),
          numeralForTest("b", [0, undefined], ["chord"]),
        ],
        [chordForTest("chord", [0, undefined])],
      );
      expect(record.rivalIdsBy("a", 1)).toEqual(["b"]);
    });

    it("finds a numeral that began long before and is still open", () => {
      const record = numeralsOf(
        [open("a")],
        ...Array.from({ length: 40 }, () => []),
        [numeralForTest("b", [40, 41])],
      );
      expect(record.rivalIdsBy("b", 41)).toEqual(["a"]);
    });

    it("gives the pairs sent along with the numerals found", () => {
      const record = recordOf(
        deltaOf({
          described: ["a", "b", "k"].map((id) =>
            describedForTest(id, "Function"),
          ),
          held: held(entriesOf([open("a"), open("b")])),
          rivals: [["a", "k"]],
        }),
      );
      expect(record.rivalIdsBy("a", 0)).toEqual(["k", "b"]);
    });
  });

  describe("snapshotAt", () => {
    const first = keyForTest("k", [0, undefined]);
    const second = keyForTest("k", [0, 1]);
    const record = () =>
      recordOf(
        deltaOf({ held: held([["k", first]]) }),
        deltaOf({ held: held([["k", second]]) }),
      );

    it("gives the engine's hypotheses as they stood after the event", () => {
      expect(record().snapshotAt(0).hypotheses.get("k")).toBe(first);
    });

    it("gives the music heard by the event", () => {
      expect(record().snapshotAt(0).heard.notes.length).toBe(1);
    });

    it("gives the expectations held after the event", () => {
      expect(record().snapshotAt(1).expectations.size).toBe(0);
    });
  });

  describe("events", () => {
    it("gives each event the likelihoods held after it", () => {
      const record = recordOf(
        deltaOf({ held: { ...held([]), likelihoods: [["k", 0.5]] } }),
        deltaOf({ held: { ...held([]), likelihoods: [["k", 0.25]] } }),
      );
      expect(record.events[0]?.likelihoods?.get("k")).toBe(0.5);
    });
  });
});

function held(hypotheses: readonly (readonly [string, EngineHypothesis])[]) {
  return { hypotheses, likelihoods: [], expectations: [] };
}

const open = (id: string) => numeralForTest(id, [0, undefined]);

const closed = (id: string): EngineHypothesis => ({
  ...open(id),
  status: "Closed",
});

function entriesOf(hypotheses: readonly EngineHypothesis[]) {
  return hypotheses.map((each) => [each.id, each] as const);
}

/** A record whose events hold the given hypotheses, each shown from the event it first appears at. */
function numeralsOf(...events: readonly (readonly EngineHypothesis[])[]) {
  const shown = new Set<string>();
  return recordOf(
    ...events.map((hypotheses) => {
      const fresh = hypotheses.filter(({ id }) => !shown.has(id));
      for (const { id } of fresh) shown.add(id);
      return deltaOf({
        described: fresh.map(({ id, layer }) => describedForTest(id, layer)),
        held: held(entriesOf(hypotheses)),
      });
    }),
  );
}
