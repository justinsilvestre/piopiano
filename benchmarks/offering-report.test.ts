import { describe, expect, it } from "vitest";
import { NO_PARTINGS } from "./agreed-partings";
import type { AgreedFigures, StandingTally } from "./agreed-readings";
import { summedTimings } from "./offer-timing";
import { correctedTable, partingTable, timingTable } from "./offering-report";

const tally: StandingTally = {
  time: 4,
  likelihood: 2,
  Preferred: 2,
  RankedBehind: 1,
  SetAside: 1,
  NeverOpened: 0,
};

const partings = {
  ...NO_PARTINGS,
  time: 4,
  Dropped: 1,
  NeverOffered: 1,
  NotPreferred: 1,
  Preferred: 1,
  OfferedOnlyInHindsight: 0.5,
};

const figures: AgreedFigures = {
  atTheTime: { key: tally, chord: tally },
  hindsight: { key: tally, chord: tally },
  partings: { key: partings, chord: partings },
};

const followed: AgreedFigures = {
  ...figures,
  atTheTime: {
    key: tally,
    chord: { ...tally, SetAside: 0, NeverOpened: 1 },
  },
};

describe("partingTable", () => {
  it("gives the partings in order of seriousness, then the time offered only in hindsight", () => {
    expect(partingTable([{ name: "one", figures }])).toContain(
      "| one | Chord | 4.0 | 25.0% | 25.0% | 25.0% | 25.0% | 12.5% |",
    );
  });
});

describe("timingTable", () => {
  it("gives the share offered at the time before how soon it is offered", () => {
    const timings = {
      key: summedTimings([]),
      chord: { ...summedTimings([]), time: 4, ByFirstEvent: 1, Never: 3 },
    };
    expect(timingTable([{ name: "one", figures, timings }])).toContain(
      "| one | Chord | 4.0 | 75.0% | 25.0% | 0.0% | 0.0% | 0.0% | 75.0% |",
    );
  });
});

describe("correctedTable", () => {
  it("gives the set-aside time each count leaves, and the time the correction removes", () => {
    expect(correctedTable([{ name: "one", figures, followed }])).toContain(
      "| 25.0% / 0.0% | 25.0% / 25.0% | 1.0 / 0.0 |",
    );
  });
});
