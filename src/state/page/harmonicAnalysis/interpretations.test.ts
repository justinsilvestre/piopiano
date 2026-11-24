import { describe, expect, it } from "vitest";
import { clementiSonatina as analysis } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import { interpretationsAt } from "#state/harmonicAnalysis/interpretation.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysis/interpretations.ts";

const lastEvent = analysis.events.length - 1;
const mostLikely = interpretationsAt(analysis, lastEvent)[0];

describe("interpretationFollowed", () => {
  it("follows the most likely interpretation with no reading chosen", () => {
    expect(interpretationFollowed(analysis, lastEvent, undefined)).toBe(
      mostLikely,
    );
  });

  it("follows the most likely interpretation when it takes the reading chosen", () => {
    expect(interpretationFollowed(analysis, lastEvent, "key-G")).toBe(
      mostLikely,
    );
  });

  describe("when the reading chosen is left out of the most likely interpretation", () => {
    const followed = interpretationFollowed(analysis, lastEvent, "key-C-on");

    it("follows an interpretation that takes the reading chosen", () => {
      expect(followed?.memberIds.has("key-C-on")).toBe(true);
    });

    it("follows the likeliest interpretation that takes the reading chosen", () => {
      expect(followed).toBe(
        interpretationsAt(analysis, lastEvent).find((each) =>
          each.memberIds.has("key-C-on"),
        ),
      );
    });

    it("leaves out the rival of the reading chosen", () => {
      expect(followed?.memberIds.has("key-G")).toBe(false);
    });
  });

  it("follows the most likely interpretation when none takes the reading chosen", () => {
    expect(interpretationFollowed(analysis, lastEvent, "no-such-reading")).toBe(
      mostLikely,
    );
  });
});
