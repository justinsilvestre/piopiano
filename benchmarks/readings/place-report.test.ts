import { describe, expect, it } from "vitest";
import { figuresOfSummary } from "../runs/summary-figures";
import { type PlaceRow, placesExplanation, placesTable } from "./place-report";

const row: PlaceRow = {
  name: "Sonatas",
  layer: "Chord",
  parting: "NeverOffered",
  spread: {
    time: 20,
    part: 2,
    places: 5,
    pieces: 3,
    piecesWithAny: 2,
    lowest: 0,
    highest: 0.25,
    most: { name: "K330/2", part: 0.75 },
  },
};

const figuresOf = (namesPieces: boolean) =>
  figuresOfSummary(`## Places\n\n${placesTable([row], namesPieces)}`).Places?.[
    "Sonatas · Chord · Never offered"
  ];

describe("placesTable", () => {
  it("gives the number of places beside the share", () => {
    expect(placesTable([row], true)).toContain("| 2.0 | 10.0% | 5 |");
  });

  it("gives the lowest and highest share among the pieces", () => {
    expect(placesTable([row], true)).toContain("| 0.0% / 25.0% |");
  });

  it("names the piece contributing the most, with its share of the parting's time", () => {
    expect(placesTable([row], true)).toContain("| K330/2, 75.0% |");
  });

  it("names no piece when asked not to", () => {
    expect(placesTable([row], false)).not.toContain("K330/2");
  });

  it("writes figures the summary's reader names by column", () => {
    expect(figuresOf(false)).toEqual({
      "Whole notes in it": 2,
      Share: 10,
      Places: 5,
      "Pieces: with any": 2,
      "Pieces: in all": 3,
      "Per piece: lowest": 0,
      "Per piece: highest": 25,
    });
  });
});

describe("placesExplanation", () => {
  it("explains the piece contributing the most where the table names it", () => {
    expect(placesExplanation(true)).toContain("Most from one piece");
  });

  it("leaves that out where the table names no piece", () => {
    expect(placesExplanation(false)).not.toContain("Most from one piece");
  });
});
