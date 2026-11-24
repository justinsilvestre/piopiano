import { describe, expect, it } from "vitest";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import {
  changeOfModeNamed,
  changeOfModeSources,
  keyNamedAgainst,
  modeChangeSentence,
} from "#state/page/harmonicAnalysis/modeChanges.ts";

const change = (label: string, claim = "The music changes key.") =>
  ({ id: "change", layer: "Key", label, claim }) satisfies Hypothesis;

describe("keyNamedAgainst", () => {
  it("names a key as the mode of a key with the same tonic", () => {
    expect(keyNamedAgainst("C minor", "C major")).toBe(
      "C minor, the minor mode of C major",
    );
  });

  it("leaves a key with another tonic as it is", () => {
    expect(keyNamedAgainst("G major", "C major")).toBe("G major");
  });
});

describe("changeOfModeNamed", () => {
  describe("for a change of key between two keys with the same tonic", () => {
    const named = changeOfModeNamed(change("C major → C minor"));

    it("names it a change of mode", () => {
      expect(named?.label).toBe("C major → C minor, a change of mode");
    });

    it("keeps the tonic and the new mode for a narrow bar", () => {
      expect(named?.shortLabel).toBe("C major → minor");
    });

    it("says that only the mode changes", () => {
      expect(named?.claim).toBe(
        "The music turns from C major to C minor. Both keys have the same tonic, the note C, so only the mode changes, from major to minor. This is a change of mode, not a change of key.",
      );
    });

    it("gives the textbooks' definition of a change of mode", () => {
      expect(named?.pattern?.name).toBe("Change of mode");
    });
  });

  describe("for a sequence that makes the change", () => {
    const named = changeOfModeNamed(
      change(
        "C minor → C major (sequential)",
        "A sequence carries the music from C minor to C major.",
      ),
    );

    it("names it a sequential change of mode", () => {
      expect(named?.label).toBe(
        "C minor → C major, a sequential change of mode",
      );
    });

    it("keeps the tonic and the new mode for a narrow bar", () => {
      expect(named?.shortLabel).toBe("C minor → major");
    });

    it("says that it changes only the mode", () => {
      expect(named?.claim).toBe(
        "A sequence carries the music from C minor to C major, changing only the mode.",
      );
    });

    it("gives the textbooks' definition of a change of mode", () => {
      expect(named?.pattern?.name).toBe("Change of mode");
    });
  });

  it("names a change of mode in a single line", () => {
    const monophonic = change("C minor → C major (monophonic)");
    expect(changeOfModeNamed(monophonic)?.label).toBe(
      "C minor → C major, a change of mode in a single line",
    );
  });

  it("leaves a change between keys with different tonics", () => {
    expect(changeOfModeNamed(change("C major → G major"))).toBeUndefined();
  });
});

describe("changeOfModeSources", () => {
  it("lists the pages of each textbook that say a change of mode keeps the tonic", () => {
    expect(changeOfModeSources).toBe(
      "Kostka, Payne & Almén, Tonal Harmony (2023), pp. 300, 312, 362; Burstein & Straus, Concise Introduction to Tonal Harmony (2014), pp. 391, 400",
    );
  });
});

describe("modeChangeSentence", () => {
  it("says that the key changes only the mode of the key before it", () => {
    expect(modeChangeSentence(key("C", "Minor"), key("C"))).toBe(
      "C minor has the same tonic as C major, the note C, so moving from C major to C minor changes only the mode, from major to minor. This is a change of mode, not a change of key.",
    );
  });
});
