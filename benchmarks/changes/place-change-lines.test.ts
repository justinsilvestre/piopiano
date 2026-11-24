import { describe, expect, it } from "vitest";
import { groundsWords, placeLine } from "./place-change-lines";
import type { PlaceChange } from "./place-changes";

const change = (more: Partial<PlaceChange> = {}): PlaceChange => ({
  piece: "Mozart K1/1",
  kind: "Mozart",
  isShared: true,
  layer: "Chord",
  change: "Lost",
  partings: ["NotPreferred", "Dropped"],
  where: "m8 b1",
  length: 0.5,
  window: [7, 7.5],
  reading: "V in C major",
  named: "V in C major",
  heard: ["G Major (V)", "E Minor (iii)"],
  unmet: [],
  ...more,
});

describe("placeLine", () => {
  it("gives the piece, where, length, reading and what each run heard", () => {
    expect(placeLine(change(), { kind: "Nothing" })).toContain(
      "- **Mozart K1/1**, chord, m8 b1, 0.5 whole notes: the experts' V in C major. Before: G Major (V); after: E Minor (iii).",
    );
  });

  it("gives the conditions a cadence fails", () => {
    expect(
      placeLine(change({ unmet: ["It ends a phrase."] }), { kind: "Nothing" }),
    ).toContain("Unmet after: It ends a phrase. Grounds");
  });
});

describe("groundsWords", () => {
  it("names the readings it rests on that were lost there too", () => {
    expect(
      groundsWords({
        kind: "Worse",
        changes: [change({ layer: "Key", named: "C major" })],
      }),
    ).toBe(
      "Grounds: a reading it rests on was lost or weakened there too (key m8 b1 C major, lost).",
    );
  });

  it("says why it cannot say", () => {
    expect(groundsWords({ kind: "Unknown", why: "no table" })).toBe(
      "Grounds: cannot say, since no table.",
    );
  });
});
