import { describe, expect, it } from "vitest";
import {
  joinedKeyPlaces,
  noSettledKeyPlaces,
  settledKeyPlacesBefore,
  settledShortfallAt,
} from "#state/harmonicAnalysis/engine/settledKeyPlaces.ts";

const run = (from: number, to: number, shortfall: number) => ({
  from,
  to,
  shortfall,
});

const settled = {
  runs: new Map([["key:0:C", [run(0, 4, 0), run(4, 10, 3)]]]),
  held: new Map([["key:0:C", [{ from: 6, to: 10 }]]]),
  alternatives: [],
};

describe("joinedKeyPlaces", () => {
  it("makes one run of the kept run and the window's where they meet with the same shortfall", () => {
    const window = {
      runs: new Map([["key:0:C", [run(10, 12, 3), run(12, 15, 8)]]]),
      held: new Map(),
    };
    expect(joinedKeyPlaces(settled, window, 10).runs.get("key:0:C")).toEqual([
      run(0, 4, 0),
      run(4, 12, 3),
      run(12, 15, 8),
    ]);
  });

  it("keeps the kept run and the window's apart where their shortfalls differ", () => {
    const window = {
      runs: new Map([["key:0:C", [run(10, 15, 1)]]]),
      held: new Map(),
    };
    expect(joinedKeyPlaces(settled, window, 10).runs.get("key:0:C")).toEqual([
      run(0, 4, 0),
      run(4, 10, 3),
      run(10, 15, 1),
    ]);
  });

  it("takes from the window only what lies from the start on", () => {
    const window = {
      runs: new Map([["key:0:C", [run(0, 15, 9)]]]),
      held: new Map(),
    };
    expect(joinedKeyPlaces(settled, window, 10).runs.get("key:0:C")).toEqual([
      run(0, 4, 0),
      run(4, 10, 3),
      run(10, 15, 9),
    ]);
  });

  it("joins the stretches over which a key is held where they meet", () => {
    const window = {
      runs: new Map(),
      held: new Map([["key:0:C", [{ from: 10, to: 14 }]]]),
    };
    expect(joinedKeyPlaces(settled, window, 10).held.get("key:0:C")).toEqual([
      { from: 6, to: 14 },
    ]);
  });
});

describe("settledKeyPlacesBefore", () => {
  it("keeps the runs before the event, cutting the one across it", () => {
    expect(
      settledKeyPlacesBefore(settled, [], () => false, 6).runs.get("key:0:C"),
    ).toEqual([run(0, 4, 0), run(4, 6, 3)]);
  });

  it("keeps no stretch of a key held only from the event on", () => {
    expect(
      settledKeyPlacesBefore(settled, [], () => false, 6).held.has("key:0:C"),
    ).toBe(false);
  });

  it("keeps the alternatives of the keys that ended by the event", () => {
    const alternatives = [
      {
        id: "key:20:G",
        shortfall: 4,
        detour: { keptBefore: 0, own: [], rejoinsAt: 0 },
      },
      {
        id: "key:40:F",
        shortfall: 2,
        detour: { keptBefore: 0, own: [], rejoinsAt: 0 },
      },
    ];
    expect(
      settledKeyPlacesBefore(
        settled,
        alternatives,
        (id) => id === "key:20:G",
        50,
      ).alternatives.map((each) => each.id),
    ).toEqual(["key:20:G"]);
  });
});

describe("settledShortfallAt", () => {
  it("gives the shortfall of the kept run covering the event", () => {
    expect(settledShortfallAt(settled, "key:0:C", 5)).toBe(3);
  });

  it("gives nothing for a key with no run kept there", () => {
    expect(settledShortfallAt(noSettledKeyPlaces, "key:0:C", 5)).toBe(
      undefined,
    );
  });
});
