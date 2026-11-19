import { describe, expect, it } from "vitest";
import {
  bassDisagreementsOf,
  type DrawnBar,
  hidingsOf,
  keyDisagreementsOf,
  rowMovesOf,
  runsOf,
} from "./label-free-screen.ts";

const bar = (id: string, row = 0, isOfSeveralChords = true): DrawnBar => ({
  id,
  row,
  isOfSeveralChords,
});

describe("hidingsOf", () => {
  describe("when a bar is drawn, missing for one event, and drawn again", () => {
    const drawn = [[bar("a")], [bar("a")], [], [bar("a")]];

    it("finds one hiding", () => {
      expect(hidingsOf(drawn)).toHaveLength(1);
    });

    it("places it at the first event the bar is missing", () => {
      expect(hidingsOf(drawn)[0]?.event).toBe(2);
    });

    it("says the bar is shown at the next event", () => {
      expect(hidingsOf(drawn)[0]?.isShownNext).toBe(true);
    });

    it("counts the events the bar was drawn before", () => {
      expect(hidingsOf(drawn)[0]?.drawnFor).toBe(2);
    });
  });

  describe("when a bar is drawn again only after several events", () => {
    const drawn = [[bar("a")], [], [], [bar("a")]];

    it("says the bar is not shown at the next event", () => {
      expect(hidingsOf(drawn)[0]?.isShownNext).toBe(false);
    });

    it("says the bar is shown later", () => {
      expect(hidingsOf(drawn)[0]?.isShownLater).toBe(true);
    });
  });

  describe("when a bar is hidden for good", () => {
    it("says the bar is not shown later", () => {
      expect(hidingsOf([[bar("a")], [], []])[0]?.isShownLater).toBe(false);
    });
  });

  describe("when a bar is drawn from its first event to the last", () => {
    it("finds no hiding", () => {
      expect(hidingsOf([[bar("a")], [bar("a")]])).toEqual([]);
    });
  });

  describe("when a bar appears for the first time after other events", () => {
    it("finds no hiding", () => {
      expect(hidingsOf([[], [bar("a")]])).toEqual([]);
    });
  });
});

describe("rowMovesOf", () => {
  describe("when a bar is drawn in another row than at the event before", () => {
    const drawn = [[bar("a", 0)], [bar("a", 2)]];

    it("finds one move", () => {
      expect(rowMovesOf(drawn)).toHaveLength(1);
    });

    it("gives the number of rows it moves", () => {
      expect(rowMovesOf(drawn)[0]?.rows).toBe(2);
    });

    it("places it at the event the bar is in its new row", () => {
      expect(rowMovesOf(drawn)[0]?.event).toBe(1);
    });
  });

  describe("when a bar keeps its row", () => {
    it("finds no move", () => {
      expect(rowMovesOf([[bar("a", 1)], [bar("a", 1)]])).toEqual([]);
    });
  });

  describe("when a bar appears in a row it was not drawn in before", () => {
    it("finds no move", () => {
      expect(rowMovesOf([[], [bar("a", 1)]])).toEqual([]);
    });
  });

  describe("when a bar of one chord moves", () => {
    it("says it is not of several chords", () => {
      const drawn = [[bar("a", 0, false)], [bar("a", 1, false)]];
      expect(rowMovesOf(drawn)[0]?.isOfSeveralChords).toBe(false);
    });
  });
});

describe("runsOf", () => {
  it("joins events that follow each other into one run", () => {
    expect(runsOf([true, true, false, true], [1, 1, 1, 1])).toHaveLength(2);
  });

  it("starts a run at its first event", () => {
    expect(runsOf([false, true, true], [1, 1, 1])[0]?.start).toBe(1);
  });

  it("adds up the time of a run in whole notes", () => {
    expect(runsOf([true, true], [0.25, 0.5])[0]?.time).toBe(0.75);
  });

  it("counts the events of a run", () => {
    expect(runsOf([true, true, true], [1, 1, 1])[0]?.events).toBe(3);
  });
});

describe("bassDisagreementsOf", () => {
  it("finds the events at which the two basses differ", () => {
    const pairs = [
      { voice: 0, numeral: 0 },
      { voice: 4, numeral: 0 },
    ];
    expect(bassDisagreementsOf(pairs, [1, 1])[0]?.start).toBe(1);
  });

  it("finds nothing where the two basses are the same", () => {
    expect(bassDisagreementsOf([{ voice: 7, numeral: 7 }], [1])).toEqual([]);
  });

  it("finds nothing where the Voices row names no bass", () => {
    expect(
      bassDisagreementsOf([{ voice: undefined, numeral: 7 }], [1]),
    ).toEqual([]);
  });

  it("finds nothing where no numeral is followed", () => {
    expect(
      bassDisagreementsOf([{ voice: 7, numeral: undefined }], [1]),
    ).toEqual([]);
  });
});

describe("keyDisagreementsOf", () => {
  const pair = (followed: string, numeral: string, isExcused = false) => ({
    followed,
    numeral,
    isExcused,
  });

  it("finds the events at which the numeral names another key", () => {
    expect(
      keyDisagreementsOf([pair("0 Major", "7 Major")], [1])[0]?.start,
    ).toBe(0);
  });

  it("finds nothing where the numeral names the followed key", () => {
    expect(keyDisagreementsOf([pair("0 Major", "0 Major")], [1])).toEqual([]);
  });

  it("finds nothing where the numeral is excused", () => {
    expect(keyDisagreementsOf([pair("0 Major", "7 Major", true)], [1])).toEqual(
      [],
    );
  });

  it("finds nothing where the Keys row follows no key", () => {
    const pairs = [
      { followed: undefined, numeral: "0 Major", isExcused: false },
    ];
    expect(keyDisagreementsOf(pairs, [1])).toEqual([]);
  });
});
