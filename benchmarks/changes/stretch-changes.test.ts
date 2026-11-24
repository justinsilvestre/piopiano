import { describe, expect, it } from "vitest";
import type { SummaryPart, SummaryPlace } from "../runs/summary-piece";
import { stretchChangesOf } from "./stretch-changes";

const part = (
  onset: number,
  end: number,
  more: Partial<SummaryPart> = {},
): SummaryPart => ({
  layer: "Chord",
  onset,
  end,
  reading: "V in C major",
  heard: "G Minor (v) in C major",
  parting: "NotPreferred",
  ...more,
});

const place = (
  where: string,
  ...parts: readonly SummaryPart[]
): SummaryPlace => ({
  layer: parts[0]?.layer ?? "Chord",
  onset: parts[0]?.onset ?? 0,
  end: parts.at(-1)?.end ?? 0,
  where,
  parts,
});

describe("stretchChangesOf", () => {
  it("finds no change where both runs part from the reading alike", () => {
    expect(
      stretchChangesOf(
        [place("m1", part(0, 1))],
        [place("m1", part(0, 1))],
        "Chord",
      ),
    ).toEqual([]);
  });

  it("takes time a run's places leave out as preferred", () => {
    const [change] = stretchChangesOf([], [place("m1", part(0, 1))], "Chord");
    expect(change?.change).toBe("Weakened");
  });

  it("gives only the stretch whose parting differs", () => {
    const [change] = stretchChangesOf(
      [place("m1", part(0, 1))],
      [
        place("m1", part(0, 0.5)),
        place("m1 b3", part(0.5, 1, { parting: "Dropped" })),
      ],
      "Chord",
    );
    expect([change?.onset, change?.end]).toEqual([0.5, 1]);
  });

  it("joins neighbouring stretches that change the same way", () => {
    expect(
      stretchChangesOf(
        [],
        [place("m1", part(0, 0.5), part(0.5, 1, { reading: "I in C major" }))],
        "Chord",
      ),
    ).toHaveLength(1);
  });

  it("keeps each reading of a joined place once, in order", () => {
    const [change] = stretchChangesOf(
      [],
      [place("m1", part(0, 0.5), part(0.5, 1, { reading: "I in C major" }))],
      "Chord",
    );
    expect(change?.readings).toEqual(["V in C major", "I in C major"]);
  });

  it("says what each run heard there", () => {
    const [change] = stretchChangesOf([], [place("m1", part(0, 1))], "Chord");
    expect([change?.heardBefore, change?.heardAfter]).toEqual([
      ["the experts' reading"],
      ["G Minor (v) in C major"],
    ]);
  });

  it("leaves out the other layer", () => {
    expect(
      stretchChangesOf(
        [],
        [place("m1", part(0, 1, { layer: "Key" }))],
        "Chord",
      ),
    ).toEqual([]);
  });

  describe("naming where a place starts", () => {
    const changed = (measures?: Parameters<typeof stretchChangesOf>[3]) =>
      stretchChangesOf(
        [place("m1", part(0, 0.25, { parting: "Dropped" }))],
        [place("m1", part(0, 1, { parting: "Dropped" }))],
        "Chord",
        measures,
      )[0]?.where;

    it("uses the measure table", () => {
      expect(changed([{ measure: 1, start: 0, length: 1, beat: 0.25 }])).toBe(
        "m1 b2",
      );
    });

    it("names how far into the enclosing place it starts without a measure table", () => {
      expect(changed()).toBe("0.25 whole notes into the place from m1");
    });

    it("uses a place that starts there without a measure table", () => {
      expect(
        stretchChangesOf([], [place("m3", part(2, 3))], "Chord")[0]?.where,
      ).toBe("m3");
    });
  });
});
