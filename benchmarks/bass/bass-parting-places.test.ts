import { describe, expect, it } from "vitest";
import {
  bassPartingPlacesOf,
  bassPlaceCountsOf,
  inBassListingOrder,
  placedBassPartingPlacesOf,
} from "./bass-parting-places";
import type { BassParting } from "./bass-partings";

const parting = (more: Partial<BassParting> = {}): BassParting => ({
  onset: 0,
  end: 0.25,
  event: 0,
  reading: "I6 in C major",
  expertMember: 1,
  expertBass: "E",
  engineMember: "the root, C",
  engineBass: "C3",
  standing: "NeverOpened",
  ...more,
});

const carryingOn = (previous: BassParting, more: Partial<BassParting> = {}) =>
  parting({ onset: previous.end, end: previous.end + 0.25, ...more });

describe("bassPartingPlacesOf", () => {
  it("joins partings that carry straight on with the same standing and bass", () => {
    const first = parting();
    expect(bassPartingPlacesOf([first, carryingOn(first)])).toHaveLength(1);
  });

  it("gives a joined place the time of all its partings", () => {
    const first = parting();
    expect(
      bassPartingPlacesOf([first, carryingOn(first)]).map(
        ({ onset, end }) => end - onset,
      ),
    ).toEqual([0.5]);
  });

  it("keeps the partings a place covers", () => {
    const first = parting();
    expect(
      bassPartingPlacesOf([first, carryingOn(first)])[0]?.parts,
    ).toHaveLength(2);
  });

  it("keeps apart partings with a gap between them", () => {
    expect(
      bassPartingPlacesOf([parting(), parting({ onset: 1, end: 1.25 })]),
    ).toHaveLength(2);
  });

  it("keeps apart partings in different standings", () => {
    const first = parting();
    expect(
      bassPartingPlacesOf([first, carryingOn(first, { standing: "SetAside" })]),
    ).toHaveLength(2);
  });

  it("keeps apart partings with different members in the engine's bass", () => {
    const first = parting();
    expect(
      bassPartingPlacesOf([
        first,
        carryingOn(first, { engineMember: "the fifth, G" }),
      ]),
    ).toHaveLength(2);
  });

  it("keeps apart partings with different bass notes taken", () => {
    const first = parting();
    expect(
      bassPartingPlacesOf([first, carryingOn(first, { engineBass: "C4" })]),
    ).toHaveLength(2);
  });

  it("keeps apart partings where the experts have different notes in the bass", () => {
    const first = parting();
    expect(
      bassPartingPlacesOf([first, carryingOn(first, { expertBass: "G" })]),
    ).toHaveLength(2);
  });
});

describe("placedBassPartingPlacesOf", () => {
  const spans = new Map([[1, { start: 0, length: 1 }]]);
  const beats = [0.25, 0.25, 0.25, 0.25];

  it("says where each place starts in the score", () => {
    expect(
      placedBassPartingPlacesOf(
        [parting({ onset: 0.5, end: 0.75, event: 2 })],
        { spans, beats },
      ).map((each) => each.where),
    ).toEqual(["m1 b3"]);
  });

  it("lists the places in the order to list them", () => {
    expect(
      placedBassPartingPlacesOf(
        [parting({ standing: "Taken" }), parting({ onset: 1, end: 2 })],
        { spans, beats },
      ).map((each) => each.standing),
    ).toEqual(["NeverOpened", "Taken"]);
  });
});

describe("inBassListingOrder", () => {
  const place = (standing: BassParting["standing"], length: number) => ({
    standing,
    onset: 0,
    end: length,
    parts: [],
  });

  it("lists the standings from never opened to taken", () => {
    expect(
      inBassListingOrder([
        place("Taken", 1),
        place("MissingMember", 1),
        place("RankedBehind", 1),
        place("SetAside", 1),
        place("NeverOpened", 1),
      ]).map((each) => each.standing),
    ).toEqual([
      "NeverOpened",
      "SetAside",
      "RankedBehind",
      "MissingMember",
      "Taken",
    ]);
  });

  it("lists the longer of two places in one standing first", () => {
    expect(
      inBassListingOrder([place("SetAside", 1), place("SetAside", 2)]).map(
        (each) => each.end,
      ),
    ).toEqual([2, 1]);
  });
});

describe("bassPlaceCountsOf", () => {
  it("counts the places in a standing", () => {
    expect(
      bassPlaceCountsOf(bassPartingPlacesOf([parting()])).NeverOpened,
    ).toBe(1);
  });

  it("counts no places in a standing none has", () => {
    expect(bassPlaceCountsOf(bassPartingPlacesOf([parting()])).Taken).toBe(0);
  });
});
