import { describe, expect, it } from "vitest";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { expectedRow } from "#state/page/harmonicAnalysis/expected.ts";
import { allRowsOf } from "#state/page/harmonicAnalysis/rowsForTest.ts";

const analysis = engineClementiSonatina();

const row = (eventIndex: number) =>
  expectedRow(
    analysis,
    eventIndex,
    undefined,
    allRowsOf(analysis, undefined).expected,
  );

const barLabelled = (eventIndex: number, label: string, from: number) =>
  row(eventIndex).bars.find(
    (bar) => bar.expectation.label === label && bar.expectation.from === from,
  );

const onsetOf = (eventIndex: number) => analysis.events[eventIndex]?.onset;

/** The last note, which the end of the music follows. */
const lastNote = analysis.events.length - 2;

/**
 * Event 14 is the B of measure 2, a neighbor tone that returns to C at event 15; event 20 the B on the third beat of measure 4, which falls to A at event 21;
 * event 35 the F♯ half-diminished chord of measure 6; event 48 the C of measure 8, a passing tone that goes on up to D.
 */
describe("expectedRow on Clementi's Sonatina", () => {
  describe("at the B of measure 4", () => {
    it("shows the leading tone's pull to C as a bar still open", () => {
      expect(barLabelled(20, "B to C", 20)?.expectation.outcome).toBe("Open");
    });

    it("runs a bar still open past the cursor", () => {
      expect(barLabelled(20, "B to C", 20)?.end).toBeGreaterThan(
        onsetOf(21) ?? 0,
      );
    });

    it("draws the open bar solid up to what has been heard", () => {
      expect(barLabelled(20, "B to C", 20)?.heardEnd).toBe(onsetOf(21));
    });

    it("shows the leading tone's pull to C once, though several readings expect it", () => {
      expect(
        row(20).bars.filter((bar) => bar.expectation.from === 20),
      ).toHaveLength(1);
    });

    it("expects the leading tone B to rise a letter name, drawn at the next note", () => {
      expect(row(20).ghosts).toContainEqual({
        index: 20,
        midi: 71,
        letterSteps: 1,
        accidental: undefined,
        atIndex: 21,
      });
    });
  });

  it("ends a bar at the note that answered it", () => {
    expect(barLabelled(15, "B to C", 14)?.end).toBe(onsetOf(15));
  });

  it("marks a bar met once the note it expected is heard", () => {
    expect(barLabelled(15, "B to C", 14)?.expectation.outcome).toBe("Met");
  });

  it("leaves the dominant's expected chord to the chords row", () => {
    expect(row(20).bars.some((bar) => bar.expectation.label === "G to C")).toBe(
      false,
    );
  });

  describe("at the C of measure 8, a passing tone in a rising line", () => {
    const fromC = () =>
      row(lastNote).bars.filter((bar) => bar.expectation.from === 48);

    it("shows one bar", () => {
      expect(fromC()).toHaveLength(1);
    });

    it("shows the passing tone's expectation, which the D met", () => {
      expect(fromC()[0]?.expectation.outcome).toBe("Met");
    });

    it("keeps the fourth degree's weaker pull to B among its reasons, where G major is heard", () => {
      const inGMajor = expectedRow(
        analysis,
        analysis.events.length - 1,
        "key:0:G",
        allRowsOf(analysis, "key:0:G").expected,
      ).bars.filter((bar) => bar.expectation.from === 48);
      expect(
        inGMajor[0]?.expectation.reasons.map((each) => each.label),
      ).toContain("C to B");
    });
  });

  it("draws the seventh's step down in the key the music is heard in, though its chord has no key", () => {
    expect(row(35).ghosts.map((ghost) => ghost.letterSteps)).toContain(-1);
  });

  it("names a passing tone's step by the key the music is heard in", () => {
    expect(
      row(lastNote).bars.find((bar) => bar.expectation.from === 51)?.expectation
        .label,
    ).toBe("F♯ to G");
  });

  it("expects nothing past the last note, since nothing comes after it", () => {
    expect(row(lastNote).ghosts).toEqual([]);
  });

  it("keeps the same number of rows from note to note", () => {
    expect(row(10).rowCount).toBe(row(40).rowCount);
  });

  it("shows nothing for an analysis written by hand", () => {
    expect(
      expectedRow(
        clementiSonatina,
        5,
        undefined,
        clementiSonatina.events.length - 1,
      ).bars,
    ).toEqual([]);
  });
});

describe("expectedRow on Clementi's Sonatina, over a stretch of it", () => {
  const stretch = { start: onsetOf(30) ?? 0, end: onsetOf(40) ?? 0 };
  const inStretch = expectedRow(analysis, 40, undefined, 1, stretch);

  it("leaves out the bars that end before the stretch", () => {
    expect(inStretch.bars.some((bar) => bar.end <= stretch.start)).toBe(false);
  });

  it("places the bars it keeps from the top row", () => {
    expect(Math.min(...inStretch.bars.map((bar) => bar.row))).toBe(0);
  });
});
