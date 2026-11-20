import { describe, expect, it } from "vitest";
import { NO_PARTINGS } from "./agreed-partings";
import { agreedTable, placeCountWords, placeLine } from "./agreed-report";

const tally = {
  time: 4,
  likelihood: 2,
  Preferred: 2,
  RankedBehind: 1,
  SetAside: 0,
  NeverOpened: 1,
};
const figures = {
  atTheTime: { key: tally, chord: tally },
  hindsight: { key: tally, chord: tally },
  partings: { key: NO_PARTINGS, chord: NO_PARTINGS },
};

describe("agreedTable", () => {
  it("gives a row for the key and one for the chord of each line", () => {
    expect(agreedTable([{ name: "one", figures }]).split("\n")).toHaveLength(4);
  });

  it("writes the time offered before the time preferred", () => {
    expect(agreedTable([{ name: "one", figures }])).toContain(
      "| 75.0% | 75.0% | 50.0% | 50.0% |",
    );
  });

  it("divides the time not preferred into behind, set aside, and never opened", () => {
    expect(agreedTable([{ name: "one", figures }])).toContain(
      "50.0% / 0.0% / 50.0%",
    );
  });
});

describe("placeLine", () => {
  const part = {
    layer: "Chord",
    onset: 0,
    end: 1.5,
    event: 0,
    reading: "V7 in C major",
    heard: "E Minor (iii) in C major",
    standing: "NeverOpened",
    parting: "NeverOffered",
    likelihood: 0,
    where: "m12 b3",
  } as const;
  const place = {
    layer: "Chord",
    parting: "NeverOffered",
    onset: 0,
    end: 1.5,
    parts: [part],
    where: "m12 b3",
  } as const;

  it("says how the engine parts from the experts' reading and where that reading stands", () => {
    expect(placeLine(place, "both experts name")).toBe(
      "- m12 b3, 1.5 whole notes, never offered: both experts name V7 in C major, where the engine prefers E Minor (iii) in C major and their reading is never opened.",
    );
  });

  it("gives together the readings over which the engine prefers the same reading", () => {
    const next = { ...part, reading: "I in C major" };
    expect(
      placeLine({ ...place, parts: [part, next] }, "both experts name"),
    ).toContain(
      "both experts name V7 in C major, then I in C major, where the engine prefers E Minor",
    );
  });

  it("names a reading once where it carries on into the next part", () => {
    expect(
      placeLine({ ...place, parts: [part, part] }, "both experts name"),
    ).toContain("name V7 in C major, where");
  });

  it("gives each reading of a place covering several in turn", () => {
    const next = { ...part, reading: "I in C major", heard: "no chord" };
    expect(
      placeLine({ ...place, parts: [part, next] }, "both experts name"),
    ).toContain(
      "their reading is never opened; then I in C major, where the engine prefers no chord",
    );
  });
});

describe("placeCountWords", () => {
  it("counts the places in each parting, most serious first", () => {
    expect(
      placeCountWords({ Dropped: 1, NeverOffered: 2, NotPreferred: 3 }),
    ).toBe("Places: 1 dropped, 2 never offered, 3 offered but not preferred.");
  });
});
