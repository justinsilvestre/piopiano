import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { chordOfNumeral } from "../references/chord-of-numeral";
import { keyLeftAt } from "./rankings-for-test";
import { readingAt, standingOf } from "./reading-standing";

/** C major throughout; a G-major triad preferred, an E-minor triad live behind it, and an F-major triad set aside, all from event 0. */
function snapshot() {
  const hypotheses: Hypothesis[] = [
    keyForTest("k", [0, undefined]),
    { ...chordForTest("g", [0, undefined]), chord: chord("G") },
    { ...chordForTest("e", [0, undefined]), chord: chord("E", "Minor") },
    {
      ...chordForTest("f", [0, undefined]),
      chord: chord("F"),
      status: "Unlikely",
    },
  ];
  return readingAt({
    hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
    likelihoods: new Map([
      ["g", 0.75],
      ["e", 0.25],
    ]),
    rankings: {
      Key: { best: [{ id: "k", from: 0, to: 1 }], alternatives: [], margin: 1 },
      Chord: {
        best: [{ id: "g", from: 0, to: 1 }],
        alternatives: [],
        margin: 1,
      },
    },
  });
}

const chordTarget = (numeral: string) => ({
  layer: "Chord" as const,
  key: key("C"),
  chord: chordOfNumeral(numeral, key("C")),
});

const standing = (numeral: string) =>
  standingOf(snapshot(), 0, chordTarget(numeral)).standing;

describe("standingOf", () => {
  it("finds a reading the likeliest way of hearing takes preferred", () => {
    expect(standing("V")).toBe("Preferred");
  });

  it("finds a reading a live rival holds ranked behind", () => {
    expect(standing("iii")).toBe("RankedBehind");
  });

  it("gives the likelihood of a reading ranked behind", () => {
    expect(standingOf(snapshot(), 0, chordTarget("iii")).likelihood).toBe(0.25);
  });

  it("finds a reading only a hypothesis no longer live holds set aside", () => {
    expect(standing("IV")).toBe("SetAside");
  });

  it("finds a reading no hypothesis holds never opened", () => {
    expect(standing("ii")).toBe("NeverOpened");
  });

  it("finds a key the likeliest way takes preferred", () => {
    expect(
      standingOf(snapshot(), 0, {
        layer: "Key",
        key: key("C"),
        chord: undefined,
      }).standing,
    ).toBe("Preferred");
  });

  describe("when the key falls beyond its margin at the event", () => {
    const leftAt = (event: number) =>
      standingOf(
        readingAt({
          hypotheses: new Map([["k", keyForTest("k", [0, undefined])]]),
          likelihoods: new Map([["k", 1]]),
          rankings: keyLeftAt("k", 2),
        }),
        event,
        { layer: "Key", key: key("C"), chord: undefined },
      );

    it("finds it set aside there", () => {
      expect(leftAt(3).standing).toBe("SetAside");
    });

    it("gives it no likelihood there", () => {
      expect(leftAt(3).likelihood).toBe(0);
    });
  });
});
