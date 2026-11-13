import * as ScorePair from "#state/ui/scorePair.ts";

describe("Ui.ScorePair", () => {
  describe("shownModes", () => {
    it("shows both modes, without scores, when nothing is scored", () => {
      expect(
        ScorePair.shownModes({ learn: undefined, perform: undefined }),
      ).toEqual([
        ["LearnMode", undefined],
        ["PerformMode", undefined],
      ]);
    });

    it("shows Perform without a score beside a Learn score", () => {
      expect(
        ScorePair.shownModes({
          learn: { percent: 0.8, perfect: false },
          perform: undefined,
        }),
      ).toEqual([
        ["LearnMode", { percent: 0.8, perfect: false }],
        ["PerformMode", undefined],
      ]);
    });

    it("shows only Perform when it vouches for Learn", () => {
      expect(
        ScorePair.shownModes({
          learn: undefined,
          perform: { percent: 0.9, perfect: false },
        }),
      ).toEqual([["PerformMode", { percent: 0.9, perfect: false }]]);
    });
  });
});
