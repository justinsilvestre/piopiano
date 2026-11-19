import { describe, expect, it } from "vitest";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import {
  keyReadingNamed,
  keyRelationOf,
} from "#state/page/harmonicAnalysisKeyNames.ts";

const reading = (label: string, claim = `The music is in ${label}.`) =>
  ({ id: "key", layer: "Key", label, claim }) satisfies Hypothesis;

describe("keyReadingNamed", () => {
  it("names a key by its relation to the home key", () => {
    expect(keyReadingNamed(reading("G major"), key("C")).label).toBe(
      "G major, the dominant key",
    );
  });

  it("keeps the key's own name for a narrow bar", () => {
    expect(keyReadingNamed(reading("G major"), key("C")).shortLabel).toBe(
      "G major",
    );
  });

  it("says the relation in the reading's sentence", () => {
    expect(keyReadingNamed(reading("E♭ major"), key("C")).claim).toBe(
      "The music is in E♭ major (♭III).",
    );
  });

  it("leaves a sentence written by hand as it is", () => {
    const written = reading("C major", "The passage opens in C major.");
    expect(keyReadingNamed(written, key("C")).claim).toBe(
      "The passage opens in C major.",
    );
  });

  it("leaves a change of key as it is", () => {
    const change = reading("C major → G major", "The music changes key.");
    expect(keyReadingNamed(change, key("C"))).toBe(change);
  });

  it("leaves a key as it is where no home key is heard", () => {
    const own = reading("G major");
    expect(keyReadingNamed(own, undefined)).toBe(own);
  });

  it("gives the same reading back for the same home key", () => {
    const own = reading("G major");
    expect(keyReadingNamed(own, key("C"))).toBe(keyReadingNamed(own, key("C")));
  });
});

describe("keyRelationOf", () => {
  it("says how a key relates to the home key", () => {
    expect(keyRelationOf(reading("A minor"), key("C"))[0]).toBe(
      "In C major, the home key, A minor is the relative minor, the key of vi.",
    );
  });

  it("says nothing about a change of key", () => {
    expect(keyRelationOf(reading("C major → G major", ""), key("C"))).toEqual(
      [],
    );
  });
});
