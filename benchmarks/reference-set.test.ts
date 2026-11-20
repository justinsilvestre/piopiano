import { describe, expect, it } from "vitest";
import { pathsOf, piecesOf, type SetName } from "./reference-set";

const ROOTS = {
  Corpus: "/corpus",
  Tavern: "/tavern",
  Beethoven: "/beethoven",
  Local: "/local",
};

const countOf = (set: SetName, kind: string) =>
  piecesOf(set).filter((piece) => piece.kind === kind).length;

describe("piecesOf", () => {
  describe("for the core set", () => {
    it("holds six Mozart sonata movements", () => {
      expect(countOf("core", "Mozart sonata movements")).toBe(6);
    });

    it("holds the 20 variation themes not held out", () => {
      expect(countOf("core", "Variation themes")).toBe(20);
    });

    it("holds one Bach prelude", () => {
      expect(countOf("core", "Bach preludes, one expert")).toBe(1);
    });

    it("holds Chopin's prelude", () => {
      expect(countOf("core", "Chopin prelude, one expert")).toBe(1);
    });
  });

  describe("for the full set", () => {
    it("holds no Beethoven sonata movement", () => {
      expect(countOf("full", "Beethoven sonata movements")).toBe(0);
    });

    it("holds the 35 Mozart sonata movements not held out", () => {
      expect(countOf("full", "Mozart sonata movements")).toBe(35);
    });

    it("holds the 19 Bach preludes not held out", () => {
      expect(countOf("full", "Bach preludes, one expert")).toBe(19);
    });
  });

  describe("for the held-out set", () => {
    const namesOf = (set: SetName) =>
      new Set(piecesOf(set).map((piece) => piece.name));

    it("holds the 14 movements of five Mozart sonatas", () => {
      expect(countOf("held-out", "Mozart sonata movements")).toBe(14);
    });

    it("holds 35 Beethoven sonata movements", () => {
      expect(countOf("held-out", "Beethoven sonata movements")).toBe(35);
    });

    it("holds the themes of seven variation sets", () => {
      expect(countOf("held-out", "Variation themes")).toBe(7);
    });

    it("holds five Bach preludes", () => {
      expect(countOf("held-out", "Bach preludes, one expert")).toBe(5);
    });

    it("shares no piece with the full set", () => {
      const full = namesOf("full");
      expect([...namesOf("held-out")].filter((name) => full.has(name))).toEqual(
        [],
      );
    });
  });
});

describe("pathsOf", () => {
  const [mozart] = piecesOf("core");
  const beethoven = piecesOf("held-out").find(
    (piece) => piece.kind === "Beethoven sonata movements",
  );

  it("finds the score under its root", () => {
    expect(mozart && pathsOf(mozart, ROOTS).score).toMatch(
      /^\/corpus\/Piano_Sonatas\/Mozart,_Wolfgang_Amadeus\/K\d+\/\d\/score\.mxl$/,
    );
  });

  it("finds each expert's analysis beside it", () => {
    expect(mozart && pathsOf(mozart, ROOTS).analyses).toHaveLength(2);
  });

  it("finds a Beethoven movement's score among the converted scores", () => {
    expect(beethoven && pathsOf(beethoven, ROOTS).score).toBe(
      "/beethoven/Piano_Sonatas/Beethoven,_Ludwig_van/Op002_No1/1/score.mxl",
    );
  });
});
