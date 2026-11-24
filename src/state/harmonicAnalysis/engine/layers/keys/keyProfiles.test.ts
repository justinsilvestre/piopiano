import { describe, expect, it } from "vitest";
import {
  keyIndexOf,
  keyOfIndex,
  keyScoresOf,
} from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";
import { keyName } from "#state/harmonicAnalysis/patterns/key.ts";

const C_MAJOR_TRIAD = (1 << 0) | (1 << 4) | (1 << 7);

describe("keyScoresOf", () => {
  it("sums the major profile over the pitch classes present, times the seconds", () => {
    expect(keyScoresOf({ pitchClasses: C_MAJOR_TRIAD, seconds: 2 })[0]).toBe(
      28,
    );
  });

  it("scores the minor keys after the major ones", () => {
    expect(keyScoresOf({ pitchClasses: C_MAJOR_TRIAD, seconds: 1 })[16]).toBe(
      13,
    );
  });

  it("gives an empty segment nothing", () => {
    expect(keyScoresOf({ pitchClasses: 0, seconds: 3 })[5]).toBe(0);
  });
});

describe("keyOfIndex", () => {
  it("spells the key in flats under a flat signature", () => {
    expect(keyName(keyOfIndex(6, -3))).toBe("G♭ major");
  });

  it("spells the key in sharps under a sharp signature", () => {
    expect(keyName(keyOfIndex(15, 3))).toBe("D♯ minor");
  });

  it("prefers the spelling with fewer sharps or flats when both lie equally near", () => {
    expect(keyName(keyOfIndex(11, -1))).toBe("B major");
  });

  it("names a minor key from an index above 11", () => {
    expect(keyName(keyOfIndex(21, 0))).toBe("A minor");
  });
});

describe("keyIndexOf", () => {
  it("counts a minor key from 12", () => {
    expect(
      keyIndexOf({ tonic: { letter: "B", alter: -1 }, mode: "Minor" }),
    ).toBe(22);
  });
});
