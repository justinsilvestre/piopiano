import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import {
  expectationLookAt,
  readingHeldAt,
  tensionLookAt,
} from "#state/page/harmonicAnalysis/inspected.ts";

const analysis = engineClementiSonatina();
const last = analysis.events.length - 1;

/**
 * Event 45 is the downbeat of measure 8, where the cadence in G major comes to rest; event 44 the F♯ of the D-major chord before it.
 * The passage is heard in C major throughout, and measures 6 to 8 can also be heard in G major.
 */
describe("tensionLookAt on Clementi's Sonatina", () => {
  it("shows the column of the note chosen", () => {
    expect(tensionLookAt(analysis, last, "key:0:G", 45)?.column.key?.sum).toBe(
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
    const [first] = readingHeldAt(analysis, 44, "key:0:C")?.open ?? [];
    expect(
      expectationLookAt(analysis, 44, "key:0:C", first?.id ?? "")?.label,
    ).toBe("F♯ to G");
  });

  it("finds nothing for an expectation no way of hearing holds", () => {
    expect(
      expectationLookAt(analysis, last, undefined, "none"),
    ).toBeUndefined();
  });
});

describe("readingHeldAt on Clementi's Sonatina", () => {
  const held = readingHeldAt(analysis, last, "key:0:G");

  it("says where a key puts the music at rest", () => {
    expect(held?.rest).toContain("a G-major triad");
  });

  it("says how far a key is from the home key", () => {
    expect(held?.distance.map((item) => item.amount)).toEqual([7]);
  });

  it("lists what a key leaves open", () => {
    expect(
      readingHeldAt(analysis, 44, "key:0:C")?.open.map((each) => each.label),
    ).toEqual(["F♯ to G"]);
  });
});
