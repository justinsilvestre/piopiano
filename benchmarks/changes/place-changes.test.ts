import { describe, expect, it } from "vitest";
import type { SummaryCadence, SummaryPiece } from "../runs/summary-piece";
import { placeChangesOf } from "./place-changes";

const cadence = (more: Partial<SummaryCadence> = {}): SummaryCadence => ({
  kind: "PAC",
  agreement: "Both",
  expert: "DCML",
  source: "Labelled",
  where: "m8 b1",
  key: "C major",
  atTheTime: "Named",
  hindsight: "Named",
  onset: 7,
  measureLength: 1,
  beat: 0.25,
  ...more,
});

const piece = (more: Partial<SummaryPiece> = {}): SummaryPiece => ({
  name: "Mozart K1/1",
  kind: "Mozart sonata movements",
  experts: [{ expert: "DCML" }, { expert: "DT" }],
  partingPlaces: [],
  cadences: { references: [cadence()] },
  ...more,
});

const lost = piece({
  cadences: { references: [cadence({ hindsight: "SetAside" })] },
});

describe("placeChangesOf", () => {
  it("gives a changed cadence a window from a measure before its arrival to a beat after", () => {
    expect(placeChangesOf([piece()], [lost])[0]?.window).toEqual([6, 7.25]);
  });

  it("counts a cadence both experts give in a piece with two experts as shared", () => {
    expect(placeChangesOf([piece()], [lost])[0]?.isShared).toBe(true);
  });

  it("says what each run named at a cadence", () => {
    expect(placeChangesOf([piece()], [lost])[0]?.heard).toEqual([
      "named at the time, named in hindsight",
      "named at the time, set aside in hindsight",
    ]);
  });

  it("gives a changed stretch its length", () => {
    const part = {
      layer: "Chord",
      onset: 1,
      end: 1.5,
      reading: "V in C major",
      heard: "no chord",
      parting: "NeverOffered",
    } as const;
    const place = { ...part, where: "m2 b1", parts: [part] };
    expect(
      placeChangesOf([piece()], [piece({ partingPlaces: [place] })])[0]?.length,
    ).toBe(0.5);
  });

  it("passes over a piece only one run holds", () => {
    expect(placeChangesOf([piece()], [{ ...lost, name: "other" }])).toEqual([]);
  });
});
