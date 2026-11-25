import { describe, expect, it } from "vitest";
import {
  chordForTest,
  numeralForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import { withAugmentedSixthNamed } from "#state/harmonicAnalysis/engine/output/augmentedSixths.ts";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const german = {
  ...chordForTest("chord:0:B♭Ger⁺⁶", [0, 1]),
  chord: chord("Bb", "GermanSixth"),
};

/** The German augmented sixth chord on B♭ heard in F major, where the numerals read it as a borrowed iv. */
const inFMajor = {
  ...numeralForTest("numeral:chord:0:B♭Ger⁺⁶:F", [0, 1], [german.id]),
  label: "F: iv",
  claim:
    "In F major, the german augmented sixth chord on B♭ is iv, borrowed from the parallel minor, working like the subdominant.",
  numeral: { kind: "Borrowed" as const, degree: 4, text: "iv" },
  key: key("F"),
};

const named = withAugmentedSixthNamed(inFMajor, new Map([[german.id, german]]));

describe("withAugmentedSixthNamed", () => {
  it("names the chord as an augmented sixth in the key whose sixth degree is its bass", () => {
    expect(named.label).toBe("Dm: Ger⁺⁶");
  });

  it("says in which key the chord belongs, and why", () => {
    expect(named.claim).toBe(
      "In D minor, the german augmented sixth chord on B♭ is Ger⁺⁶, an augmented sixth chord leading to the dominant. It belongs to D minor, whose sixth degree, B♭, is its bass, though the music around it is heard in F major.",
    );
  });

  it("leaves a numeral of another chord as it is", () => {
    const tonic = numeralForTest("numeral:chord:1:C:C", [1, 2], ["chord:1:C"]);
    expect(
      withAugmentedSixthNamed(
        tonic,
        new Map([["chord:1:C", chordForTest("chord:1:C", [1, 2])]]),
      ),
    ).toBe(tonic);
  });
});
