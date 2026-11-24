import { describe, expect, it } from "vitest";
import { NO_PARTINGS } from "./agreed-partings";
import { partingSpreadOf } from "./parting-spread";

const piece = (name: string, time: number, dropped: number, places = 1) => ({
  name,
  tally: {
    ...NO_PARTINGS,
    time,
    Dropped: dropped,
    places: { ...NO_PARTINGS.places, Dropped: places },
  },
});

const PIECES = [
  piece("one", 10, 1),
  piece("two", 4, 2, 3),
  piece("three", 2, 0, 0),
];

describe("partingSpreadOf", () => {
  it("sums the time in the parting", () => {
    expect(partingSpreadOf(PIECES, "Dropped").part).toBe(3);
  });

  it("sums the agreed time", () => {
    expect(partingSpreadOf(PIECES, "Dropped").time).toBe(16);
  });

  it("sums the places", () => {
    expect(partingSpreadOf(PIECES, "Dropped").places).toBe(4);
  });

  it("counts the pieces with any time in the parting", () => {
    expect(partingSpreadOf(PIECES, "Dropped").piecesWithAny).toBe(2);
  });

  it("counts the pieces with agreed time", () => {
    expect(
      partingSpreadOf([...PIECES, piece("four", 0, 0, 0)], "Dropped").pieces,
    ).toBe(3);
  });

  it("gives the lowest share among the pieces", () => {
    expect(partingSpreadOf(PIECES, "Dropped").lowest).toBe(0);
  });

  it("gives the highest share among the pieces", () => {
    expect(partingSpreadOf(PIECES, "Dropped").highest).toBe(0.5);
  });

  it("leaves a piece without agreed time out of the lowest share", () => {
    expect(
      partingSpreadOf([piece("one", 10, 1), piece("four", 0, 0, 0)], "Dropped")
        .lowest,
    ).toBe(0.1);
  });

  it("names the piece with the most time in the parting", () => {
    expect(partingSpreadOf(PIECES, "Dropped").most?.name).toBe("two");
  });

  it("gives that piece's share of the parting's time", () => {
    expect(partingSpreadOf(PIECES, "Dropped").most?.part).toBeCloseTo(2 / 3);
  });

  it("names no piece where there is no time in the parting", () => {
    expect(partingSpreadOf(PIECES, "NeverOffered").most).toBeUndefined();
  });
});
