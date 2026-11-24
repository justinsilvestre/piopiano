import { describe, expect, it } from "vitest";
import type { Rankings } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { chordOfNumeral } from "../references/chord-of-numeral";
import type { PlacedLabel } from "../references/place-labels";
import { keyLeftAt } from "./rankings-for-test";
import {
  retentionOf,
  retentionsOf,
  summedRetentions,
} from "./reading-retention";

const EVENT_ONSETS = [0, 0.25, 0.5, 0.75];

/**
 * C major throughout with likelihood 1; on events 2 and 3 a G-major triad on the best path, an E-minor triad as a live rival with likelihood 0.5,
 * a second E-minor triad with likelihood 0.25, and an F-major triad set aside as unlikely.
 */
function reading(rankings: Rankings = {}): Readonly<{
  hypotheses: ReadonlyMap<string, Hypothesis>;
  likelihoods: ReadonlyMap<string, number>;
  rankings: Rankings;
}> {
  const hypotheses: Hypothesis[] = [
    keyForTest("k", [0, undefined]),
    { ...chordForTest("g", [2, undefined]), chord: chord("G") },
    { ...chordForTest("e", [2, undefined]), chord: chord("E", "Minor") },
    { ...chordForTest("e2", [2, undefined]), chord: chord("E", "Minor") },
    {
      ...chordForTest("f", [2, undefined]),
      chord: chord("F"),
      status: "Unlikely",
    },
  ];
  return {
    hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
    likelihoods: new Map([
      ["k", 1],
      ["g", 1],
      ["e", 0.5],
      ["e2", 0.25],
    ]),
    rankings,
  };
}

function label(numeral: string, onset = 0.5, end = 1): PlacedLabel {
  return {
    measure: 1,
    beat: 1,
    key: key("C"),
    numeral,
    chord: chordOfNumeral(numeral, key("C")),
    onset,
    end,
  };
}

const chordOf = (numeral: string) =>
  retentionOf(label(numeral), reading(), EVENT_ONSETS).chord;

describe("retentionOf", () => {
  it("keeps a cadential six-four that the analysis reads as the dominant", () => {
    expect(chordOf("Cad64").kept).toBe(0.5);
  });

  describe("for a reading on the best path", () => {
    it("keeps it for the label's whole time", () => {
      expect(chordOf("V7").kept).toBe(0.5);
    });

    it("weights its likelihood of 1 by time", () => {
      expect(chordOf("V7").likelihood).toBe(0.5);
    });
  });

  describe("for a reading held by a live rival", () => {
    it("keeps it", () => {
      expect(chordOf("iii").kept).toBe(0.5);
    });

    it("takes the greatest likelihood among the hypotheses that read it", () => {
      expect(chordOf("iii").likelihood).toBe(0.25);
    });
  });

  describe("for a reading set aside", () => {
    it("does not keep it", () => {
      expect(chordOf("IV").kept).toBe(0);
    });

    it("gives it no likelihood", () => {
      expect(chordOf("IV").likelihood).toBe(0);
    });
  });

  describe("for a reading held beneath the chords on the surface", () => {
    it("keeps it", () => {
      const base = reading();
      const held = {
        ...chordForTest("h", [2, undefined]),
        kind: "HeldChord",
        chord: chord("A", "Minor"),
      } as unknown as Hypothesis;
      const withHeld = {
        ...base,
        hypotheses: new Map([...base.hypotheses, ["h", held]]),
        likelihoods: new Map([...base.likelihoods, ["h", 0.5]]),
      };
      expect(retentionOf(label("vi"), withHeld, EVENT_ONSETS).chord.kept).toBe(
        0.5,
      );
    });
  });

  describe("for a reading never opened", () => {
    it("does not keep it", () => {
      expect(chordOf("ii").kept).toBe(0);
    });
  });

  it("counts the distinct live readings at each event, weighted by time", () => {
    expect(chordOf("V").readings).toBe(1);
  });

  it("works out the key in the same way", () => {
    expect(
      retentionOf(label("V"), reading(), EVENT_ONSETS).key.likelihood,
    ).toBe(0.5);
  });

  it("does not keep a key where it falls beyond its margin", () => {
    expect(
      retentionOf(label("V"), reading(keyLeftAt("k", 2)), EVENT_ONSETS).key
        .kept,
    ).toBe(0);
  });
});

describe("retentionsOf", () => {
  /** Snapshots after events 0 to 3, where only the snapshot after event 1 keeps the G-major triad. */
  const snapshots = [0, 1, 2, 3].map((event) => {
    const { hypotheses, likelihoods, rankings } = reading();
    const g = hypotheses.get("g");
    const kept = g && {
      ...g,
      start: 0,
      status: event === 1 ? "Open" : "Closed",
    };
    return {
      hypotheses: new Map([...hypotheses, ["g", kept as Hypothesis]]),
      likelihoods,
      rankings,
    };
  });

  it("works out the reading at the time from the snapshot at the last event of the label's span", () => {
    expect(
      retentionsOf([label("V", 0, 0.5)], snapshots, EVENT_ONSETS)[0]?.atTheTime
        .chord.kept,
    ).toBe(0.5);
  });

  it("works out the reading in hindsight from the last snapshot", () => {
    expect(
      retentionsOf([label("V", 0, 0.5)], snapshots, EVENT_ONSETS)[0]?.hindsight
        .chord.kept,
    ).toBe(0);
  });
});

describe("summedRetentions", () => {
  it("adds the figures of several labels", () => {
    const one = retentionsOf([label("V7")], [reading()], EVENT_ONSETS);
    expect(summedRetentions([...one, ...one]).hindsight.chord.kept).toBe(1);
  });
});
