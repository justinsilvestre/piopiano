import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { picardyThird } from "#state/harmonicAnalysis/patterns/chromaticChord.ts";
import {
  cadentialSixFour,
  passingDominantChord,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { tonicization } from "#state/harmonicAnalysis/patterns/numeral.ts";
import { phrasePairNotPeriod } from "#state/harmonicAnalysis/patterns/period.ts";
import {
  keyReadingNamed,
  keyRelationOf,
  readingNamed,
} from "#state/page/harmonicAnalysis/keyNames.ts";
import { keysByPlace } from "#state/page/harmonicAnalysis/keysForTest.ts";
import { keyModeChangeOf } from "#state/page/harmonicAnalysis/parallelKeys.ts";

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

  it("names a key with no name by the key with the same tonic it follows", () => {
    expect(
      keyReadingNamed(reading("C minor"), key("F"), key("C", "Major")).label,
    ).toBe("C minor, the minor mode of C major");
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

/** A six-four over E heard in A minor, read as a cadential six-four there, and a dominant passing between two tonic chords in G major. */
describe("readingNamed", () => {
  const over = (
    id: string,
    label: string,
    dependsOn: readonly string[],
    pattern?: Hypothesis["pattern"],
  ): Hypothesis => ({
    id,
    layer: "Function",
    label,
    claim: "",
    dependsOn,
    ...(pattern === undefined ? {} : { pattern }),
  });
  const hypotheses: readonly Hypothesis[] = [
    reading("A minor"),
    { ...reading("G major"), id: "key-G" },
    { id: "chord-Am/E", layer: "Harmony", label: "Am/E", claim: "" },
    over("six-four", "Am: i⁶₄", ["chord-Am/E", "key"]),
    over("cad", "Cad⁶₄", ["six-four"], cadentialSixFour),
    over("V43", "G: V⁴₃", ["chord-Am/E", "key-G"]),
    over("passing", "V⁴₃ passing", ["V43"], passingDominantChord),
    over("picardy", "Picardy third", ["six-four"], picardyThird),
    {
      ...over("V/V", "G: V⁷/V", ["chord-Am/E", "key-G"]),
      shortLabel: "V⁷/V",
    },
    {
      id: "tonicized",
      layer: "Key",
      label: "V tonicized",
      claim: "",
      dependsOn: ["V/V"],
      pattern: tonicization,
    },
    {
      id: "pair",
      layer: "Phrase",
      label: phrasePairNotPeriod.name,
      claim: "",
      pattern: phrasePairNotPeriod,
    },
  ];
  const analysis = {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    events: [],
    hypotheses,
  } satisfies Analysis;
  const named = (id: string) =>
    readingNamed(
      analysis,
      hypotheses.find((each) => each.id === id) as Hypothesis,
      key("C"),
    );

  it("gives a cadential six-four the key of the numeral it reads", () => {
    expect(named("cad").label).toBe("Am: Cad⁶₄");
  });

  it("gives a passing dominant chord the key of the numeral it reads", () => {
    expect(named("passing").label).toBe("G: V⁴₃ passing");
  });

  it("keeps the label without its key for a narrow bar", () => {
    expect(named("cad").shortLabel).toBe("Cad⁶₄");
  });

  it("leaves other readings over a numeral as they are", () => {
    expect(named("picardy").label).toBe("Picardy third");
  });

  it("names a key by its relation to the home key", () => {
    expect(named("key-G").label).toBe("G major, the dominant key");
  });

  it("names a tonicization for the chord it tonicizes", () => {
    expect(named("tonicized").label).toBe("tonicization of V (D major)");
  });

  it("names a form of phrase as the textbook does", () => {
    expect(named("pair").label).toBe("Phrase group");
  });

  it("gives the same reading back each time", () => {
    expect(named("cad")).toBe(named("cad"));
  });
});

/** The keys of `keysByPlace` with G minor offered at the third event under G major, and a change from G major to G minor. */
describe("readingNamed, for a key that changes the mode of the key before it", () => {
  const relabeled = (id: string, label: string) =>
    (keysByPlace.hypotheses ?? []).map((hypothesis) =>
      hypothesis.id === id
        ? { ...hypothesis, label, claim: `The music is in ${label}.` }
        : hypothesis,
    );
  const change: Hypothesis = {
    id: "change",
    layer: "Key",
    label: "G major → G minor",
    claim: "The music changes key from G major to G minor.",
  };
  const analysis: Analysis = {
    ...keysByPlace,
    hypotheses: [...relabeled("aside", "G minor"), change],
  };
  const named = (id: string) =>
    readingNamed(
      analysis,
      analysis.hypotheses?.find((each) => each.id === id) as Hypothesis,
      key("C"),
      2,
    );

  it("names the key as the mode of the key it follows", () => {
    expect(named("aside").label).toBe("G minor, the minor mode of G major");
  });

  it("names the change of key as a change of mode", () => {
    expect(named("change").label).toBe("G major → G minor, a change of mode");
  });

  it("says in a closer look that only the mode changes", () => {
    const aside = analysis.hypotheses?.find((each) => each.id === "aside");
    expect(
      aside && keyModeChangeOf(analysis, 2, aside, key("C"))?.against,
    ).toBe("G major");
  });

  it("says nothing more in a closer look where the key before is the home key", () => {
    const withHome: Analysis = {
      ...keysByPlace,
      hypotheses: relabeled("aside", "C minor"),
    };
    const aside = withHome.hypotheses?.find((each) => each.id === "aside");
    expect(
      aside && keyModeChangeOf(withHome, 2, aside, key("C")),
    ).toBeUndefined();
  });
});
