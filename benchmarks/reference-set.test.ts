import { describe, expect, it } from "vitest";
import { pathsOf, piecesOf } from "./reference-set";

const ROOTS = { Corpus: "/corpus", Tavern: "/tavern", Local: "/local" };

const countOf = (set: "core" | "full", kind: string) =>
  piecesOf(set).filter((piece) => piece.kind === kind).length;

describe("piecesOf", () => {
  describe("for the core set", () => {
    it("holds six Mozart sonata movements", () => {
      expect(countOf("core", "Mozart sonata movements")).toBe(6);
    });

    it("holds every variation theme", () => {
      expect(countOf("core", "Variation themes")).toBe(27);
    });

    it("holds one Bach prelude", () => {
      expect(countOf("core", "Bach preludes, one expert")).toBe(1);
    });

    it("holds Chopin's prelude", () => {
      expect(countOf("core", "Chopin prelude, one expert")).toBe(1);
    });
  });

  describe("for the full set", () => {
    it("holds the 49 Mozart sonata movements with two aligned analyses", () => {
      expect(countOf("full", "Mozart sonata movements")).toBe(49);
    });

    it("holds the 24 Bach preludes", () => {
      expect(countOf("full", "Bach preludes, one expert")).toBe(24);
    });
  });
});

describe("pathsOf", () => {
  const [mozart] = piecesOf("core");

  it("finds the score under its root", () => {
    expect(mozart && pathsOf(mozart, ROOTS).score).toMatch(
      /^\/corpus\/Piano_Sonatas\/Mozart,_Wolfgang_Amadeus\/K\d+\/\d\/score\.mxl$/,
    );
  });

  it("finds each expert's analysis beside it", () => {
    expect(mozart && pathsOf(mozart, ROOTS).analyses).toHaveLength(2);
  });
});
