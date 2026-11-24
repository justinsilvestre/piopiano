import { describe, expect, it } from "vitest";
import type { Parted } from "./agreed-partings";
import type { PartingPlace } from "./parting-places";
import { inListingOrder } from "./piece-readings";

const place = (
  parting: Parted,
  length: number,
  layer: PartingPlace["layer"] = "Chord",
): PartingPlace => ({ layer, parting, onset: 0, end: length, parts: [] });

const lengthsOf = (places: readonly PartingPlace[]) =>
  inListingOrder(places).map((each) => each.end);

describe("inListingOrder", () => {
  it("lists dropped places before those never offered, and those before the ones offered but not preferred", () => {
    expect(
      inListingOrder([
        place("NotPreferred", 1),
        place("NeverOffered", 2),
        place("Dropped", 3),
      ]).map((each) => each.parting),
    ).toEqual(["Dropped", "NeverOffered", "NotPreferred"]);
  });

  it("lists the longer of two places in the same parting first", () => {
    expect(
      lengthsOf([place("NeverOffered", 1), place("NeverOffered", 2)]),
    ).toEqual([2, 1]);
  });

  it("lists chords before keys", () => {
    expect(
      inListingOrder([
        place("Dropped", 1, "Key"),
        place("NotPreferred", 1),
      ]).map((each) => each.layer),
    ).toEqual(["Chord", "Key"]);
  });

  it("lists every place", () => {
    expect(
      inListingOrder(Array.from({ length: 30 }, () => place("Dropped", 1))),
    ).toHaveLength(30);
  });
});
