import { describe, expect, it } from "vitest";
import type { SummaryPiece } from "../runs/summary-piece";
import { type PermittedLoss, partingInRun } from "./permitted-losses";

const part = {
  layer: "Chord",
  onset: 1,
  end: 2,
  reading: "V in C major",
  heard: "no chord",
  parting: "Dropped",
} as const;

const piece: SummaryPiece = {
  name: "Mozart K1/1",
  kind: "Mozart sonata movements",
  experts: [{ expert: "DCML" }, { expert: "DT" }],
  partingPlaces: [{ ...part, where: "m2 b1", parts: [part] }],
  cadences: {
    references: [
      {
        kind: "PAC",
        agreement: "Both",
        expert: "DCML",
        source: "Labelled",
        where: "m8 b1",
        key: "C major",
        atTheTime: "Named",
        hindsight: "Named",
      },
    ],
  },
  measures: [
    { measure: 1, start: 0, length: 1, beat: 0.25 },
    { measure: 2, start: 1, length: 1, beat: 0.25 },
  ],
};

const loss = (more: Partial<PermittedLoss> = {}): PermittedLoss => ({
  piece: "Mozart K1/1",
  layer: "Chord",
  where: "m2 b3",
  reading: "V in C major",
  lostIn: "abc1234",
  answerable: "Chord",
  note: "",
  ...more,
});

describe("partingInRun", () => {
  it("finds a chord still lost inside a parting place", () => {
    expect(partingInRun(loss(), [piece])).toBe("Dropped");
  });

  it("takes a chord no parting place covers as preferred", () => {
    expect(partingInRun(loss({ where: "m1 b2" }), [piece])).toBe("Preferred");
  });

  it("finds a cadence offered again", () => {
    expect(
      partingInRun(loss({ layer: "Cadence", where: "m8 b1", reading: "PAC" }), [
        piece,
      ]),
    ).toBe("NotPreferred");
  });

  it("cannot say for a piece the run does not hold", () => {
    expect(
      partingInRun(loss({ piece: "Mozart K2/1" }), [piece]),
    ).toBeUndefined();
  });
});
