import { describe, expect, it } from "vitest";
import {
  keyNameBeside,
  keyNameByMode,
  keyRelationSentences,
} from "#state/harmonicAnalysis/keyRelationWords.ts";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

describe("keyNameBeside", () => {
  it("names the dominant key after its own name", () => {
    expect(keyNameBeside(key("G"), key("C"))).toBe("G major, the dominant key");
  });

  it("names the relative minor", () => {
    expect(keyNameBeside(key("A", "Minor"), key("C"))).toBe(
      "A minor, the relative minor",
    );
  });

  it("names the relative major of a minor home key", () => {
    expect(keyNameBeside(key("C"), key("A", "Minor"))).toBe(
      "C major, the relative major",
    );
  });

  it("names the relative minor of the dominant", () => {
    expect(keyNameBeside(key("E", "Minor"), key("C"))).toBe(
      "E minor, the relative minor of the dominant",
    );
  });

  it("names the parallel minor as the minor mode of the home key", () => {
    expect(keyNameBeside(key("C", "Minor"), key("C"))).toBe(
      "C minor, the minor mode of the home key",
    );
  });

  it("names the dominant major of a minor home key", () => {
    expect(keyNameBeside(key("E"), key("A", "Minor"))).toBe(
      "E major, the dominant major",
    );
  });

  it("names the home key", () => {
    expect(keyNameBeside(key("C"), key("C"))).toBe("C major, the home key");
  });

  it("gives a key with no name the numeral of its tonic", () => {
    expect(keyNameBeside(key("Eb"), key("C"))).toBe("E♭ major (♭III)");
  });

  describe("after a key with the same tonic in the other mode", () => {
    it("names a key with no name as the mode of that key", () => {
      expect(keyNameBeside(key("C", "Minor"), key("F"), key("C"))).toBe(
        "C minor, the minor mode of C major",
      );
    });

    it("keeps a name the key has by the home key", () => {
      expect(keyNameBeside(key("C"), key("F"), key("C", "Minor"))).toBe(
        "C major, the dominant key",
      );
    });
  });

  describe("after a key with another tonic", () => {
    it("gives a key with no name the numeral of its tonic", () => {
      expect(keyNameBeside(key("Eb"), key("C"), key("C", "Minor"))).toBe(
        "E♭ major (♭III)",
      );
    });
  });
});

describe("keyNameByMode", () => {
  it("names a key as the mode of the key with the same tonic", () => {
    expect(keyNameByMode(key("A"), key("A", "Minor"))).toBe(
      "A major, the major mode of A minor",
    );
  });
});

describe("keyRelationSentences", () => {
  it("says the home key is where the music is first heard", () => {
    expect(keyRelationSentences(key("C"), key("C"))).toEqual([
      "C major is the home key, the key the music is first heard in.",
    ]);
  });

  it("says how the dominant key relates and that it is closely related", () => {
    expect(keyRelationSentences(key("G"), key("C"))).toEqual([
      "In C major, the home key, G major is the dominant key, the key of V.",
      "G major has one sharp in its key signature and C major has none, only one apart, so the two keys are closely related.",
    ]);
  });

  it("says a key with no name is the key of its numeral and distantly related", () => {
    expect(keyRelationSentences(key("Eb"), key("C"))).toEqual([
      "In C major, the home key, E♭ major is the key of ♭III.",
      "E♭ major has three flats in its key signature and C major has none, more than one apart, so the two keys are distantly related.",
    ]);
  });

  it("says the relative key shares the home key's signature", () => {
    expect(keyRelationSentences(key("C"), key("A", "Minor"))[1]).toBe(
      "C major and A minor share a key signature, so the two keys are closely related.",
    );
  });

  it("says moving to the parallel key changes the mode", () => {
    expect(keyRelationSentences(key("C", "Minor"), key("C"))[1]).toBe(
      "The two keys share a tonic, so moving between them changes the mode rather than the key.",
    );
  });

  it("says a home key with no sharps or flats has none, where it comes first", () => {
    expect(keyRelationSentences(key("C"), key("G"))[1]).toBe(
      "C major has no sharps or flats in its key signature and G major has one sharp, only one apart, so the two keys are closely related.",
    );
  });

  it("says the home key spelled another way is no change of key", () => {
    expect(keyRelationSentences(key("C#"), key("Db"))).toEqual([
      "C♯ major is the home key, D♭ major, spelled another way. Its tonic sounds the same, so the music has not changed key.",
    ]);
  });
});
