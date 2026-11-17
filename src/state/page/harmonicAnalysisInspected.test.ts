import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import {
  expectationLookAt,
  readingHeldAt,
  tensionLookAt,
} from "#state/page/harmonicAnalysisInspected.ts";

const analysis = engineClementiSonatina();
const last = analysis.events.length - 1;

/** Event 45 is the downbeat of measure 8, where the cadence in G major comes to rest; G major is heard from event 35. */
describe("tensionLookAt on Clementi's Sonatina", () => {
  it("shows the column of the note chosen", () => {
    expect(tensionLookAt(analysis, last, undefined, 45)?.column.key?.sum).toBe(
      7,
    );
  });

  it("names where the note is", () => {
    expect(tensionLookAt(analysis, last, undefined, 45)?.place).toBe(
      "Measure 8, beat 1",
    );
  });

  it("shows nothing for a note not heard yet", () => {
    expect(tensionLookAt(analysis, 10, undefined, 45)).toBeUndefined();
  });
});

describe("expectationLookAt on Clementi's Sonatina", () => {
  it("finds an expectation the way of hearing followed holds", () => {
    const [first] = readingHeldAt(analysis, last, "key:35:G")?.open ?? [];
    expect(
      expectationLookAt(analysis, last, "key:35:G", first?.id ?? "")?.label,
    ).toBe("a return to C major");
  });

  it("finds nothing for an expectation no way of hearing holds", () => {
    expect(
      expectationLookAt(analysis, last, undefined, "none"),
    ).toBeUndefined();
  });
});

describe("readingHeldAt on Clementi's Sonatina", () => {
  const held = readingHeldAt(analysis, last, "key:35:G");

  it("says where a key puts the music at rest", () => {
    expect(held?.rest).toContain("a G-major triad");
  });

  it("says how far a key is from the home key", () => {
    expect(held?.distance.map((item) => item.amount)).toEqual([7]);
  });

  it("lists what a key leaves open", () => {
    expect(held?.open.map((each) => each.label)).toEqual([
      "a return to C major",
    ]);
  });
});
