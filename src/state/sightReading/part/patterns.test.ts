import * as Patterns from "#state/sightReading/part/patterns.ts";
import type { Detector } from "#state/sightReading/pattern.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

describe("SightReading.Part.Patterns.wholeExcerptIds", () => {
  it("lists every pattern found by looking at an excerpt as a whole, in catalog order", () => {
    const actual = Pattern.catalog
      .filter((pattern) => isWholeExcerpt(Pattern.detectorFor(pattern.id)))
      .map((pattern) => pattern.id);
    expect(actual).toEqual(Patterns.wholeExcerptIds);
  });
});

function isWholeExcerpt(detector: Detector): boolean {
  return detector.kind === "Notes";
}
