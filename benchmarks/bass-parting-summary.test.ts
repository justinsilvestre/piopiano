import { describe, expect, it } from "vitest";
import {
  NO_BASS_PARTINGS,
  summedBassPartingFigures,
} from "./bass-parting-figures";
import { bassPartingTable } from "./bass-parting-summary";

const figures = summedBassPartingFigures([
  {
    shared: 8,
    preferred: 6,
    sameBass: 4,
    standings: {
      NeverOpened: 1,
      SetAside: 0.5,
      RankedBehind: 0.5,
      MissingMember: 0,
      Taken: 0,
    },
    places: { ...NO_BASS_PARTINGS.places, NeverOpened: 3 },
  },
]);

const rowOf = (rows: Parameters<typeof bassPartingTable>[0]) =>
  bassPartingTable(rows).split("\n")[2];

describe("bassPartingTable", () => {
  it("gives the time the experts name a chord and its bass", () => {
    expect(rowOf([{ name: "Mozart", figures }])).toMatch(
      /^\| Mozart \| 8\.0 \|/,
    );
  });

  it("gives the share of that time the engine prefers the experts' chord", () => {
    expect(rowOf([{ name: "Mozart", figures }])).toContain("| 75.0% |");
  });

  it("gives the share of that with the same bass", () => {
    expect(rowOf([{ name: "Mozart", figures }])).toContain("| 66.7% |");
  });

  it("gives the share of the time with another bass in each standing", () => {
    expect(rowOf([{ name: "Mozart", figures }])).toContain(
      "| 50.0% / 25.0% / 25.0% / 0.0% / 0.0% |",
    );
  });

  it("gives the number of places", () => {
    expect(rowOf([{ name: "Mozart", figures }])).toMatch(/\| 3 \|$/);
  });

  it("gives dashes where there is no time to divide", () => {
    expect(rowOf([{ name: "Mozart", figures: NO_BASS_PARTINGS }])).toContain(
      "| – | – | – / – / – / – / – |",
    );
  });
});
