import { describe, expect, it } from "vitest";
import {
  meetingAmong,
  PlacedHypotheses,
} from "#state/harmonicAnalysis/engine/collections/placedHypotheses.ts";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";

const short = chordForTest("short", [10, 12]);
const long = chordForTest("long", [0, 200]);

function placed() {
  const kept = new PlacedHypotheses();
  for (const each of [short, long]) kept.add(each);
  return kept;
}

describe("PlacedHypotheses", () => {
  it("finds a hypothesis whose span meets the range", () => {
    expect(placed().meeting("Chord", 11, 11)).toContain(short);
  });

  it("leaves out a hypothesis whose span lies before the range", () => {
    expect(placed().meeting("Chord", 13, 20)).not.toContain(short);
  });

  it("finds a hypothesis with a long span that began long before the range", () => {
    expect(placed().meeting("Chord", 150, 151)).toEqual([long]);
  });

  it("finds a hypothesis by where it begins", () => {
    expect(placed().beginningAtInRankOrder("Chord", [10])).toEqual([short]);
  });

  it("counts the event a span ends at as one it meets", () => {
    expect(placed().meeting("Chord", 12, 12)).toContain(short);
  });
});

describe("meetingAmong", () => {
  it("finds a hypothesis with no end", () => {
    const open = chordForTest("open", [5, undefined]);
    expect(meetingAmong([short, open], 300, 300)).toEqual([open]);
  });

  it("finds hypotheses in order of rank, given their ranks", () => {
    const ranks = new Map([
      [long.id, 1],
      [short.id, 0],
    ]);
    expect(
      meetingAmong([short, long], 11, 11, (each) => ranks.get(each.id) ?? 0),
    ).toEqual([short, long]);
  });
});
