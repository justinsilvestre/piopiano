import { describe, expect, it } from "vitest";
import { NO_PARTINGS } from "./agreed-partings";
import { agreedTable, divergenceLine } from "./agreed-report";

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

describe("divergenceLine", () => {
  it("says where the experts' reading stands where the engine prefers another", () => {
    expect(
      divergenceLine(
        {
          layer: "Chord",
          onset: 0,
          end: 1.5,
          event: 0,
          reading: "V7 in C major",
          heard: "E Minor (iii) in C major",
          standing: "NeverOpened",
          likelihood: 0,
          place: "m12 b3",
        },
        "both experts name",
      ),
    ).toBe(
      "- m12 b3, 1.5 whole notes: both experts name V7 in C major; the engine prefers E Minor (iii) in C major; their reading is never opened.",
    );
  });
});
