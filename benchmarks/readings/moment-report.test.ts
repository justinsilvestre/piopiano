import { describe, expect, it } from "vitest";
import { NO_MOMENTS } from "./moment-readings";
import { blankTable, momentTable } from "./moment-report";
import { summedMomentFigures } from "./moments-by-agreement";

const agree = {
  time: 2,
  keys: 2,
  chords: 3,
  roots: 2,
  groupedChords: 2,
  blank: 0.5,
};
const differ = {
  time: 1,
  keys: 1,
  chords: 2,
  roots: 1,
  groupedChords: 1,
  blank: 0,
};
const byAgreement = {
  keysAgree: agree,
  keysDiffer: differ,
  chordsAgree: agree,
  chordsDiffer: differ,
};
const moments = { atTheTime: byAgreement, hindsight: byAgreement };

describe("momentTable", () => {
  it("gives the chords per moment where the experts agree beside where they differ", () => {
    expect(momentTable([{ name: "one", moments }])).toContain(
      "| one | Chords | 2.0 | 1.50 / 1.50 | 1.0 | 2.00 / 2.00 |",
    );
  });

  it("gives the chords per moment with the same root counted once", () => {
    expect(momentTable([{ name: "one", moments }])).toContain(
      "| one | Chords, one per root | 2.0 | 1.00 / 1.00 | 1.0 | 1.00 / 1.00 |",
    );
  });

  it("gives the chords per moment with each group of rivals of the same notes counted once", () => {
    expect(momentTable([{ name: "one", moments }])).toContain(
      "| one | Chords, rivals of the same notes as one | 2.0 | 1.00 / 1.00 | 1.0 | 1.00 / 1.00 |",
    );
  });

  it("leaves the differing time blank where there is none", () => {
    const one = summedMomentFigures([]);
    expect(momentTable([{ name: "one", moments: one }])).toContain(
      "| one | Keys | 0.0 | – / – | 0.0 | – / – |",
    );
  });
});

describe("blankTable", () => {
  it("gives the music left without a chord, and the agreed time left without one", () => {
    expect(
      blankTable([
        {
          name: "one",
          moments,
          blanks: { time: 4, atTheTime: 1, hindsight: 0 },
        },
      ]),
    ).toContain("| one | 4.0 | 25.0% / 0.0% | 2.0 | 25.0% / 25.0% |");
  });

  it("writes a dash where no chord is agreed", () => {
    const none = { ...byAgreement, chordsAgree: NO_MOMENTS };
    expect(
      blankTable([
        {
          name: "one",
          moments: { atTheTime: none, hindsight: none },
          blanks: { time: 0, atTheTime: 0, hindsight: 0 },
        },
      ]),
    ).toContain("| one | 0.0 | – / – | 0.0 | – / – |");
  });
});
