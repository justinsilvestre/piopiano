import { describe, expect, it } from "vitest";
import { hypothesesOf, layers } from "#state/harmonicAnalysis/analysis.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import {
  entries,
  entryOf,
  layerTerm,
  piecesOf,
} from "#state/harmonicAnalysis/glossary.ts";

const termsOf = (text: string) =>
  piecesOf(text).flatMap((piece) => (piece.term ? [piece.term] : []));

describe("piecesOf", () => {
  it("gives text without terms back whole", () => {
    expect(piecesOf("G again.")).toEqual([{ text: "G again." }]);
  });

  it("marks a term and keeps the text around it", () => {
    expect(piecesOf("The D is a passing tone between E and C.")).toEqual([
      { text: "The D is a " },
      { text: "passing tone", term: "PassingTone" },
      { text: " between E and C." },
    ]);
  });

  it("keeps the capitals of the text", () => {
    expect(piecesOf("Leading tone")[0]?.text).toBe("Leading tone");
  });

  it("finds a term in the plural", () => {
    expect(termsOf("The F and E are passing tones.")).toEqual(["PassingTone"]);
  });

  it("takes the longest term where one contains another", () => {
    expect(termsOf("a half cadence in C major")).toEqual(["HalfCadence"]);
  });

  it("marks a group of phrases as one term", () => {
    expect(termsOf("It closes a likely group of phrases.")).toEqual([
      "GroupOfPhrases",
    ]);
  });

  it("marks a change of mode as a move between parallel keys", () => {
    expect(termsOf("This is a change of mode, not a change of key.")).toEqual([
      "ParallelKey",
    ]);
  });

  it("finds each of several terms", () => {
    expect(termsOf("tonic and dominant of C major")).toEqual([
      "Tonic",
      "Dominant",
    ]);
  });

  it("leaves a term inside a longer word alone", () => {
    expect(termsOf("The subdominants and supertonics")).toEqual([]);
  });

  it("marks the dominant key as a key rather than as a chord", () => {
    expect(termsOf("G major is the dominant key.")).toEqual(["DominantKey"]);
  });

  it("marks the relative minor of the dominant as two terms", () => {
    expect(termsOf("the relative minor of the dominant")).toEqual([
      "RelativeKey",
      "Dominant",
    ]);
  });

  it("marks keys that are closely related", () => {
    expect(termsOf("the two keys are closely related")).toEqual([
      "CloselyRelatedKeys",
    ]);
  });

  it("marks the home key", () => {
    expect(termsOf("In C major, the home key, A minor")).toEqual(["HomeKey"]);
  });

  it("finds a numeral written with a figure", () => {
    expect(termsOf("ii⁶, V, I: the cadence")).toEqual([
      "RomanNumeral",
      "Cadence",
    ]);
  });
});

describe("the glossary", () => {
  it("explains every term in at most three sentences", () => {
    const long = entries.filter(
      (entry) => (entry.explanation.match(/[.?!](\s|$)/g) ?? []).length > 3,
    );
    expect(long.map((entry) => entry.name)).toEqual([]);
  });

  it("has a term for every row of the analysis", () => {
    expect(layers.map((layer) => entryOf(layerTerm(layer)).term)).toEqual(
      layers.map(layerTerm),
    );
  });

  it("finds its own terms by their first phrase", () => {
    const missed = entries.filter(
      (entry) =>
        entry.phrases[0] !== undefined &&
        termsOf(entry.phrases[0])[0] !== entry.term,
    );
    expect(missed.map((entry) => entry.name)).toEqual([]);
  });

  it("explains the terms of the Clementi analysis's cadences", () => {
    const claims = hypothesesOf(clementiSonatina)
      .filter((hypothesis) => hypothesis.layer === "Cadence")
      .flatMap((hypothesis) => termsOf(hypothesis.claim));
    expect(new Set(claims)).toEqual(
      new Set([
        "Bass",
        "Dominant",
        "HalfCadence",
        "Tonic",
        "PerfectAuthenticCadence",
      ]),
    );
  });
});
