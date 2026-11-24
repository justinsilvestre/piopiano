import { describe, expect, it } from "vitest";
import { groundsOf } from "./loss-grounds";
import type { PlaceChange } from "./place-changes";

const change = (more: Partial<PlaceChange> = {}): PlaceChange => ({
  piece: "Mozart K1/1",
  kind: "Mozart sonata movements",
  isShared: true,
  layer: "Chord",
  change: "Lost",
  partings: ["NotPreferred", "Dropped"],
  where: "m8 b1",
  length: 1,
  window: [7, 8],
  reading: "V in C major",
  named: "V in C major",
  heard: ["G Major (V)", "E Minor (iii)"],
  unmet: [],
  ...more,
});

const cadence = change({
  layer: "Cadence",
  length: undefined,
  window: [6, 7.25],
});
const GROUNDS = { Key: [], Chord: ["Key"], Cadence: ["Chord"] } as const;

describe("groundsOf", () => {
  it("finds a lost reading it rests on over the same music", () => {
    expect(
      groundsOf(cadence, [cadence, change({ window: [7, 7.5] })], GROUNDS).kind,
    ).toBe("Worse");
  });

  it("finds a gained reading it rests on over the same music", () => {
    expect(
      groundsOf(cadence, [change({ change: "Gained" })], GROUNDS).kind,
    ).toBe("Better");
  });

  it("finds the grounds unchanged where nothing it rests on changed there", () => {
    expect(groundsOf(cadence, [change({ window: [8, 9] })], GROUNDS).kind).toBe(
      "Unchanged",
    );
  });

  it("looks only at the layers it rests on", () => {
    expect(groundsOf(cadence, [change({ layer: "Key" })], GROUNDS).kind).toBe(
      "Unchanged",
    );
  });

  it("looks only at the same piece", () => {
    expect(
      groundsOf(cadence, [change({ piece: "Mozart K2/1" })], GROUNDS).kind,
    ).toBe("Unchanged");
  });

  it("says a key rests on nothing measured", () => {
    expect(groundsOf(change({ layer: "Key" }), [], GROUNDS).kind).toBe(
      "Nothing",
    );
  });

  it("cannot say without the table of what rests on what", () => {
    expect(groundsOf(cadence, [], undefined).kind).toBe("Unknown");
  });

  it("cannot say for a cadence without its time", () => {
    expect(groundsOf({ ...cadence, window: undefined }, [], GROUNDS).kind).toBe(
      "Unknown",
    );
  });
});
