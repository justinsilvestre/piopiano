import { describe, expect, it } from "vitest";
import type { Divergence } from "./agreed-readings";
import { partingPlacesOf, placeCountsOf } from "./parting-places";

const stretch = (
  onset: number,
  end: number,
  more: Partial<Divergence> = {},
): Divergence => ({
  layer: "Chord",
  onset,
  end,
  event: 0,
  reading: "V in C major",
  heard: "no chord",
  standing: "NeverOpened",
  parting: "NeverOffered",
  likelihood: 0,
  ...more,
});

describe("partingPlacesOf", () => {
  it("joins stretches in the same parting with no gap between them into one place", () => {
    expect(
      partingPlacesOf([
        stretch(0, 1),
        stretch(1, 2, { reading: "I in C major" }),
      ]),
    ).toHaveLength(1);
  });

  it("keeps the readings a place covers in order", () => {
    const [place] = partingPlacesOf([
      stretch(0, 1),
      stretch(1, 2, { reading: "I in C major" }),
    ]);
    expect(place?.parts.map((each) => each.reading)).toEqual([
      "V in C major",
      "I in C major",
    ]);
  });

  it("runs a place from its first stretch's onset to its last stretch's end", () => {
    const [place] = partingPlacesOf([stretch(0, 1), stretch(1, 2.5)]);
    expect([place?.onset, place?.end]).toEqual([0, 2.5]);
  });

  it("starts a new place after a gap", () => {
    expect(partingPlacesOf([stretch(0, 1), stretch(1.5, 2)])).toHaveLength(2);
  });

  it("starts a new place where the parting changes", () => {
    expect(
      partingPlacesOf([
        stretch(0, 1),
        stretch(1, 2, { parting: "Dropped", standing: "SetAside" }),
      ]),
    ).toHaveLength(2);
  });

  it("joins the stretches of a layer across those of the other layer between them", () => {
    expect(
      partingPlacesOf([
        stretch(0, 1, { layer: "Key" }),
        stretch(0, 1),
        stretch(1, 2, { layer: "Key" }),
      ]).filter((each) => each.layer === "Key"),
    ).toHaveLength(1);
  });

  it("joins stretches given out of time order", () => {
    expect(partingPlacesOf([stretch(1, 2), stretch(0, 1)])).toHaveLength(1);
  });
});

describe("placeCountsOf", () => {
  it("counts a layer's places in each parting", () => {
    const places = partingPlacesOf([
      stretch(0, 1),
      stretch(2, 3),
      stretch(4, 5, { parting: "Dropped" }),
      stretch(0, 1, { layer: "Key" }),
    ]);
    expect(placeCountsOf(places, "Chord")).toEqual({
      Dropped: 1,
      NeverOffered: 2,
      NotPreferred: 0,
    });
  });
});
