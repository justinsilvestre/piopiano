import { describe, expect, it } from "vitest";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  cadencedGroup,
  cadencedGroupBegun,
  phrase,
  standingOnTheDominant,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { groupNamed } from "#state/page/harmonicAnalysis/groupNames.ts";

const group: Hypothesis = {
  id: "cadenced-group:0:12",
  layer: "Group",
  label: "Cadenced group",
  claim: "One or more phrases, closed by a structural cadence at the goal.",
  pattern: cadencedGroup,
};

describe("groupNamed", () => {
  describe("for phrases grouped up to a cadence", () => {
    it("labels the group in plain words", () => {
      expect(groupNamed(group).label).toBe("Group closing with a cadence");
    });

    it("names its pattern in the same words", () => {
      expect(groupNamed(group).pattern?.name).toBe(
        "Group closing with a cadence",
      );
    });

    it("says what it is without the word structural", () => {
      expect(groupNamed(group).claim).toBe(
        "One or more phrases heard together, closed by a strong cadence at its goal.",
      );
    });

    it("says so where several cadences are heard at its goal", () => {
      const several = {
        ...group,
        claim:
          "One or more phrases, closed by one of the structural cadences at the goal.",
      };
      expect(groupNamed(several).claim).toBe(
        "One or more phrases heard together, closed by one of the strong cadences heard at its goal.",
      );
    });

    it("labels the group for the kind of cadence that closes it, where one is given", () => {
      expect(groupNamed(group, "half cadence").label).toBe(
        "Group closing with a half cadence",
      );
    });

    it("puts an before the kind of cadence where its sound asks for it", () => {
      expect(groupNamed(group, "imperfect authentic cadence").label).toBe(
        "Group closing with an imperfect authentic cadence",
      );
    });

    it("keeps the plain name for its pattern whatever the cadence", () => {
      expect(groupNamed(group, "half cadence").pattern?.name).toBe(
        "Group closing with a cadence",
      );
    });

    it("cites Caplin's cadenced group beside the definition", () => {
      expect(groupNamed(group).pattern?.variants?.[0]?.citation.page).toBe(16);
    });
  });

  it("labels a group still under way as heading for a cadence", () => {
    const begun = { ...group, pattern: cadencedGroupBegun };
    expect(groupNamed(begun).label).toBe("Group heading for a cadence");
  });

  describe("for a group still under way at the end of the music", () => {
    const begun = { ...group, pattern: cadencedGroupBegun };

    it("labels it as ending with the music", () => {
      expect(groupNamed(begun, undefined, true).label).toBe(
        "Group ending with the music",
      );
    });

    it("says that the music ends before a strong cadence closes it", () => {
      expect(groupNamed(begun, undefined, true).claim).toBe(
        "A group of phrases begins here and goes on to the end of the music. No strong cadence was heard to close it.",
      );
    });

    it("names its pattern as ending with the music", () => {
      expect(groupNamed(begun, undefined, true).pattern?.name).toBe(
        "Group ending with the music",
      );
    });

    it("keeps the words for a group heading for a cadence before the end", () => {
      expect(groupNamed(begun, undefined, false).label).toBe(
        "Group heading for a cadence",
      );
    });
  });

  it("labels a standing on the dominant by its name", () => {
    const standing = {
      ...group,
      label: "Standing on the dominant",
      pattern: standingOnTheDominant,
    };
    expect(groupNamed(standing).label).toBe("Standing on the dominant");
  });

  it("gives back any other reading as it is", () => {
    const other = { ...group, layer: "Phrase" as const, pattern: phrase };
    expect(groupNamed(other)).toBe(other);
  });
});
