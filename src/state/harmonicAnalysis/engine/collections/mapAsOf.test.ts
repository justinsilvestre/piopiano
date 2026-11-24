import { describe, expect, it } from "vitest";
import {
  keysChanged,
  MapAsOf,
} from "#state/harmonicAnalysis/engine/collections/mapAsOf.ts";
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

describe("keysChanged", () => {
  it("reads the keys from the record for views of consecutive events", () => {
    const versioned = recordedFrom([first, second, third]);
    expect([...keysChanged(versioned.asOf(0), versioned.asOf(1))]).toEqual([
      "a",
      "c",
    ]);
  });

  it("compares the views of events further apart key by key", () => {
    const versioned = recordedFrom([first, second, third]);
    expect([...keysChanged(versioned.asOf(0), versioned.asOf(2))]).toEqual([
      "a",
      "c",
      "b",
    ]);
  });

  it("compares plain maps key by key", () => {
    expect([...keysChanged(first, third)]).toEqual(["c", "a", "b"]);
  });
});

describe("MapAsOf", () => {
  it("gives the values a key held up to its event, each with the event it was set at", () => {
    const versioned = recordedFrom([first, second, third]);
    expect(new MapAsOf(versioned, 1).history("a")).toEqual([
      [0, "a0"],
      [1, "a1"],
    ]);
  });
});
