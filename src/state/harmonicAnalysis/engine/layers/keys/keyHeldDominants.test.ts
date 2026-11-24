import { describe, expect, it } from "vitest";
import { heldDominantCreditsOf } from "#state/harmonicAnalysis/engine/layers/keys/keyHeldDominants.ts";
import { keyScoresOf } from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";

const maskOf = (...pitchClasses: readonly number[]) =>
  pitchClasses.reduce((mask, pitchClass) => mask | (1 << pitchClass), 0);

const C_MAJOR = 0;
const C_MINOR = 12;
const G_MAJOR = 7;

/** C major's dominant triad over its root. */
const G_OVER_G = { pitchClasses: maskOf(7, 11, 2), bassPitchClass: 7 };

/** The credits of a segment of the pitch classes over the bass, lasting two seconds, after a segment of C major's dominant triad over its root. */
function creditsOf(
  bassPitchClass: number | undefined,
  ...pitchClasses: number[]
) {
  const mask = maskOf(...pitchClasses);
  return heldDominantCreditsOf(
    { pitchClasses: mask, bassPitchClass },
    G_OVER_G,
    keyScoresOf({ pitchClasses: mask, seconds: 2 }),
  );
}

describe("heldDominantCreditsOf", () => {
  describe("when the dominant triad of C is held over G", () => {
    const scores = keyScoresOf({ pitchClasses: maskOf(7, 11, 2), seconds: 2 });
    const credits = creditsOf(7, 7, 11, 2);

    it("credits staying in C major with what G major scores beyond it", () => {
      expect(credits?.[C_MAJOR]).toBeCloseTo(
        (scores[G_MAJOR] ?? 0) - (scores[C_MAJOR] ?? 0),
      );
    });

    it("credits staying in C minor with what G major scores beyond it", () => {
      expect(credits?.[C_MINOR]).toBeCloseTo(
        (scores[G_MAJOR] ?? 0) - (scores[C_MINOR] ?? 0),
      );
    });

    it("credits no other key", () => {
      expect(
        Array.from(credits ?? []).filter(
          (credit, key) => credit !== 0 && key !== C_MAJOR && key !== C_MINOR,
        ),
      ).toEqual([]);
    });
  });

  it("credits nothing when C major already scores more than G major", () => {
    expect(creditsOf(7, 7, 11, 2, 5)?.[C_MAJOR] ?? 0).toBe(0);
  });

  it("credits nothing when the lowest note is not the root", () => {
    expect(creditsOf(11, 7, 11, 2)).toBeUndefined();
  });

  it("credits nothing when a note outside the dominant seventh sounds", () => {
    expect(creditsOf(7, 7, 11, 2, 4)).toBeUndefined();
  });

  it("credits nothing in a segment with no note", () => {
    expect(creditsOf(undefined)).toBeUndefined();
  });

  describe("when the segment before does not sound the same dominant over its root", () => {
    const creditsAfter = (
      before: Parameters<typeof heldDominantCreditsOf>[1],
    ) =>
      heldDominantCreditsOf(
        G_OVER_G,
        before,
        keyScoresOf({ pitchClasses: G_OVER_G.pitchClasses, seconds: 2 }),
      );

    it("credits nothing after a segment over another bass", () => {
      expect(
        creditsAfter({ pitchClasses: maskOf(7, 11, 2), bassPitchClass: 11 }),
      ).toBeUndefined();
    });

    it("credits nothing after a segment with a note outside the dominant seventh", () => {
      expect(
        creditsAfter({ pitchClasses: maskOf(7, 0, 4), bassPitchClass: 7 }),
      ).toBeUndefined();
    });

    it("credits nothing at the first segment", () => {
      expect(creditsAfter(undefined)).toBeUndefined();
    });
  });
});
