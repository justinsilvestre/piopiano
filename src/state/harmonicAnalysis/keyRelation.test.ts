import { describe, expect, it } from "vitest";
import {
  isCloselyRelated,
  keyNumeralOf,
  keyOfName,
  relationOf,
} from "#state/harmonicAnalysis/keyRelation.ts";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

describe("relationOf", () => {
  describe("when the home key is major", () => {
    it("names the home key itself", () => {
      expect(relationOf(key("C"), key("C"))).toBe("Home");
    });

    it("names the key a fifth above the dominant key", () => {
      expect(relationOf(key("G"), key("C"))).toBe("Dominant");
    });

    it("names the key a fifth below the subdominant key", () => {
      expect(relationOf(key("F"), key("C"))).toBe("Subdominant");
    });

    it("names the minor key with the same signature the relative key", () => {
      expect(relationOf(key("A", "Minor"), key("C"))).toBe("Relative");
    });

    it("names the minor key on the same tonic the parallel key", () => {
      expect(relationOf(key("C", "Minor"), key("C"))).toBe("Parallel");
    });

    it("names the relative minor of the dominant", () => {
      expect(relationOf(key("E", "Minor"), key("C"))).toBe(
        "RelativeOfDominant",
      );
    });

    it("names the relative minor of the subdominant", () => {
      expect(relationOf(key("D", "Minor"), key("C"))).toBe(
        "RelativeOfSubdominant",
      );
    });

    it("leaves a distant key unnamed", () => {
      expect(relationOf(key("Eb"), key("C"))).toBe("Unnamed");
    });

    it("leaves the minor key on the dominant unnamed", () => {
      expect(relationOf(key("G", "Minor"), key("C"))).toBe("Unnamed");
    });

    it("names the home key spelled another way", () => {
      expect(relationOf(key("C#"), key("Db"))).toBe("Respelled");
    });
  });

  describe("when the home key is minor", () => {
    it("names the minor key a fifth above the dominant key", () => {
      expect(relationOf(key("E", "Minor"), key("A", "Minor"))).toBe("Dominant");
    });

    it("names the major key a fifth above the dominant major", () => {
      expect(relationOf(key("E"), key("A", "Minor"))).toBe("DominantMajor");
    });

    it("names the minor key a fifth below the subdominant key", () => {
      expect(relationOf(key("D", "Minor"), key("A", "Minor"))).toBe(
        "Subdominant",
      );
    });

    it("names the major key with the same signature the relative key", () => {
      expect(relationOf(key("C"), key("A", "Minor"))).toBe("Relative");
    });

    it("names the major key on the same tonic the parallel key", () => {
      expect(relationOf(key("A"), key("A", "Minor"))).toBe("Parallel");
    });

    it("names the relative major of the dominant", () => {
      expect(relationOf(key("G"), key("A", "Minor"))).toBe(
        "RelativeOfDominant",
      );
    });

    it("names the relative major of the subdominant", () => {
      expect(relationOf(key("F"), key("A", "Minor"))).toBe(
        "RelativeOfSubdominant",
      );
    });
  });
});

describe("keyNumeralOf", () => {
  it("writes a major key on a lowered degree with a flat", () => {
    expect(keyNumeralOf(key("Eb"), key("C"))).toBe("♭III");
  });

  it("writes a minor key in small numerals", () => {
    expect(keyNumeralOf(key("E", "Minor"), key("C"))).toBe("iii");
  });

  it("measures a key in a minor home key against the natural minor scale", () => {
    expect(keyNumeralOf(key("G"), key("A", "Minor"))).toBe("VII");
  });

  it("writes a key on a raised degree of a minor home key with a sharp", () => {
    expect(keyNumeralOf(key("G#", "Minor"), key("A", "Minor"))).toBe("♯vii");
  });

  it("writes the home key as I", () => {
    expect(keyNumeralOf(key("F"), key("F"))).toBe("I");
  });

  it("writes the dominant of the dominant as II", () => {
    expect(keyNumeralOf(key("D"), key("C"))).toBe("II");
  });
});

describe("isCloselyRelated", () => {
  it("counts a key whose signature has one sharp more", () => {
    expect(isCloselyRelated(key("A"), key("D"))).toBe(true);
  });

  it("counts the relative key, with the same signature", () => {
    expect(isCloselyRelated(key("B", "Minor"), key("D"))).toBe(true);
  });

  it("leaves out the parallel key", () => {
    expect(isCloselyRelated(key("D", "Minor"), key("D"))).toBe(false);
  });

  it("leaves out the dominant major of a minor key", () => {
    expect(isCloselyRelated(key("E"), key("A", "Minor"))).toBe(false);
  });
});

describe("keyOfName", () => {
  it("reads a key from its name", () => {
    expect(keyOfName("E♭ major")).toEqual(key("Eb"));
  });

  it("reads a minor key with a sharp", () => {
    expect(keyOfName("F♯ minor")).toEqual(key("F#", "Minor"));
  });

  it("reads nothing from a change of key", () => {
    expect(keyOfName("C major → G major")).toBeUndefined();
  });
});
