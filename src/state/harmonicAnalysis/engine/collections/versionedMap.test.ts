import { describe, expect, it } from "vitest";
import type { MapAsOf } from "#state/harmonicAnalysis/engine/collections/mapAsOf.ts";
import { VersionedMap } from "#state/harmonicAnalysis/engine/collections/versionedMap.ts";

/** A versioned map that recorded the given maps, one per event from event 0, comparing every key. */
function recordedFrom(
  maps: readonly ReadonlyMap<string, string>[],
): VersionedMap<string> {
  const versioned = new VersionedMap<string>();
  maps.forEach((map, event) => {
    versioned.recordMap(event, map);
  });
  return versioned;
}

const first = new Map([
  ["a", "a0"],
  ["b", "b0"],
]);
const second = new Map([
  ["a", "a1"],
  ["b", "b0"],
  ["c", "c1"],
]);
const third = new Map([
  ["c", "c1"],
  ["a", "a1"],
]);

describe("VersionedMap", () => {
  describe("as of an event", () => {
    it("gives the value a key held then", () => {
      expect(recordedFrom([first, second, third]).asOf(0).get("a")).toBe("a0");
    });

    it("gives the latest value of a key changed later", () => {
      expect(recordedFrom([first, second, third]).asOf(2).get("a")).toBe("a1");
    });

    it("leaves out a key that was removed by then", () => {
      expect(recordedFrom([first, second, third]).asOf(2).has("b")).toBe(false);
    });

    it("leaves out a key that had not appeared by then", () => {
      expect(recordedFrom([first, second, third]).asOf(0).has("c")).toBe(false);
    });

    it("has the size the map had then", () => {
      expect(recordedFrom([first, second, third]).asOf(1).size).toBe(3);
    });

    it("lists the entries in the order the keys first appeared", () => {
      expect([...recordedFrom([first, second, third]).asOf(2)]).toEqual([
        ["a", "a1"],
        ["c", "c1"],
      ]);
    });

    it("holds the entries of the map it was recorded from", () => {
      expect(new Map(recordedFrom([first, second, third]).asOf(1))).toEqual(
        second,
      );
    });
  });

  describe("reading the values that pass a test", () => {
    const isLate = (value: string) => value.endsWith("1");

    it("gives those the map held then, in the order the keys first appeared", () => {
      const view = recordedFrom([first, second, third]).asOf(
        1,
      ) as MapAsOf<string>;
      expect([...view.valuesPassing(isLate)]).toEqual(["a1", "c1"]);
    });

    it("leaves out a key whose value then fails the test though a later one passes", () => {
      const view = recordedFrom([first, second, third]).asOf(
        0,
      ) as MapAsOf<string>;
      expect([...view.valuesPassing(isLate)]).toEqual([]);
    });

    it("finds a value recorded after the test was first asked about", () => {
      const versioned = recordedFrom([first]);
      [...(versioned.asOf(0) as MapAsOf<string>).valuesPassing(isLate)];
      versioned.recordMap(1, second);
      const view = versioned.asOf(1) as MapAsOf<string>;
      expect([...view.valuesPassing(isLate)]).toEqual(["a1", "c1"]);
    });
  });

  describe("when told which keys may have changed", () => {
    it("records only those keys", () => {
      const versioned = new VersionedMap<string>();
      versioned.recordMap(0, first);
      versioned.recordMap(1, second, ["c"]);
      expect(versioned.asOf(1).get("a")).toBe("a0");
    });
  });

  describe("keys changed at an event", () => {
    it("are those whose value differs from the event before", () => {
      expect(recordedFrom([first, second, third]).changedAt(2)).toEqual(["b"]);
    });

    it("include keys that first appear there", () => {
      expect(recordedFrom([first, second, third]).changedAt(1)).toEqual([
        "a",
        "c",
      ]);
    });
  });

  describe("when given the changes of an event", () => {
    it("counts a removed key out of the size", () => {
      const versioned = new VersionedMap<string>();
      versioned.recordMap(0, first);
      versioned.record(1, [["b", undefined]]);
      expect(versioned.asOf(1).size).toBe(1);
    });
  });
});
