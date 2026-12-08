import { describe, expect, it } from "vitest";
import {
  ghostBox,
  ghostPlaces,
  ledgerLineOffsets,
} from "#web/score-ghost-place.ts";

const head = { left: 100, top: 50, width: 12, height: 10 };
const halfSpace = 5;
/** The gap left between a ghost and the step's heads: about half of half a staff space. */
const gap = 3;

describe("ghostBox", () => {
  it("raises a ghost half a staff space for each letter name above its head", () => {
    expect(ghostBox(head, 3, 5, 300).top).toBe(35);
  });

  it("lowers a ghost half a staff space for each letter name below its head", () => {
    expect(ghostBox(head, -2, 5, 300).top).toBe(60);
  });

  it("centers a ghost on the given place", () => {
    expect(ghostBox(head, 0, 5, 300).left).toBe(294);
  });

  it("gives a ghost the size of its head", () => {
    expect(ghostBox(head, 0, 5, 300).width).toBe(12);
  });
});

/** A ghost a number of letter names above `head`, in line with it, with an accidental as wide as given. */
function ghost(letterSteps: number, accidentalWidth = 0) {
  return { box: ghostBox(head, letterSteps, halfSpace, 106), accidentalWidth };
}

type Box = { left: number; top: number; width: number; height: number };

/** The surroundings of a step whose only head is `head`, with other things drawn around it, in a share of the score reaching from `left` to 300 pixels. */
function around(obstacles: Box[] = [], left = 0, right = 300) {
  return {
    heads: [head],
    obstacles,
    ghosts: [],
    share: { left, right },
    measure: { left: 0, right: 300 },
  };
}

/** The surroundings of a step whose only head is `head`, at the start of a measure whose barline is at `left`. */
function atBarline(left: number) {
  return {
    heads: [head],
    obstacles: [],
    ghosts: [],
    share: { left, right: 300 },
    measure: { left, right: 300 },
  };
}

/** Where the ghosts of a step are centered. */
function centersOf(
  ghosts: ReturnType<typeof ghost>[],
  surroundings: ReturnType<typeof around>,
) {
  return ghostPlaces(ghosts, surroundings, halfSpace).map(
    ({ center }) => center,
  );
}

/** Where the accidentals of a step's ghosts begin. */
function accidentalLeftsOf(
  ghosts: ReturnType<typeof ghost>[],
  surroundings: ReturnType<typeof around>,
) {
  return ghostPlaces(ghosts, surroundings, halfSpace).map(
    ({ accidentalLeft }) => accidentalLeft,
  );
}

describe("ghostPlaces", () => {
  it("lines a ghost up with its step's heads when it is a third or more from them", () => {
    expect(centersOf([ghost(2)], around())).toEqual([106]);
  });

  it("puts a ghost a second from a head just before the step's heads", () => {
    expect(centersOf([ghost(1)], around())).toEqual([100 - gap - 6]);
  });

  it("puts a ghost at a head's own place just before the step's heads", () => {
    expect(centersOf([ghost(0, 8)], around())).toEqual([100 - gap - 6]);
  });

  it("puts a ghost's accidental just before it", () => {
    expect(accidentalLeftsOf([ghost(0, 8)], around())).toEqual([
      100 - gap - 12 - 1.5 - 8,
    ]);
  });

  it("moves a ghost further back past an accidental written before the step's heads", () => {
    const accidental = { left: 88, top: 42, width: 8, height: 16 };
    const [center = 0] = centersOf([ghost(1)], around([accidental]));
    expect(center + 6).toBeLessThanOrEqual(88 + halfSpace / 4);
  });

  it("puts a ghost after the step's heads when the start of its measure leaves no room before them", () => {
    const [center = 0] = centersOf([ghost(1)], atBarline(96));
    expect(center - 6).toBeGreaterThanOrEqual(112);
  });

  it("leaves room after the step's heads for a ghost's accidental", () => {
    const [left = 0] = accidentalLeftsOf([ghost(0, 8)], atBarline(96));
    expect(left).toBeGreaterThanOrEqual(112);
  });

  describe("when the step's share has no room beside its heads", () => {
    it("draws a ghost over the step's head at its own pitch", () => {
      expect(centersOf([ghost(1)], around([], 95, 118))).toEqual([106]);
    });

    it("says that it draws a ghost over the step's head", () => {
      const [place] = ghostPlaces([ghost(1)], around([], 95, 118), halfSpace);
      expect(place?.isOverNote).toBe(true);
    });

    it("draws a ghost over the step's head at full size", () => {
      const [place] = ghostPlaces([ghost(1)], around([], 95, 118), halfSpace);
      expect(place?.size).toBe(1);
    });

    it("draws a ghost over the step's head rather than reach towards the next step's note", () => {
      const next = { left: 124, top: 42, width: 12, height: 10 };
      expect(centersOf([ghost(1)], around([next], 92, 118))).toEqual([106]);
    });

    it("puts the accidental of a ghost over the step's head just before it, within the share", () => {
      expect(accidentalLeftsOf([ghost(1, 8)], around([], 85, 118))).toEqual([
        100 - 1.5 - 8,
      ]);
    });

    it("moves the accidental of a ghost over the step's head back past the step's own accidental", () => {
      const own = { left: 88, top: 42, width: 8, height: 16 };
      const [left = 0] = accidentalLeftsOf(
        [ghost(1, 8)],
        around([own], 70, 118),
      );
      expect(left + 8).toBeLessThanOrEqual(88);
    });

    it("leaves out the accidental of a ghost over the step's head where the share has no room for it", () => {
      const [place] = ghostPlaces(
        [ghost(1, 8)],
        around([], 98, 118),
        halfSpace,
      );
      expect(place?.showsAccidental).toBe(false);
    });

    it("draws the accidental of a ghost over the step's head smaller where only a smaller one fits in the share", () => {
      const [place] = ghostPlaces(
        [ghost(1, 8)],
        around([], 95, 118),
        halfSpace,
      );
      expect(place?.accidentalWidth).toBeLessThan(8);
    });

    it("sets ghosts a second apart over the step's head side by side", () => {
      const [first = 0, second = 0] = centersOf(
        [ghost(1, 8), ghost(2, 8)],
        around([], 95, 125),
      );
      expect(second - first).toBe(12);
    });

    it("moves ghosts a second apart over the step's head as little as keeps them within a narrow share", () => {
      const [first = 0, second = 0] = centersOf(
        [ghost(1), ghost(2)],
        around([], 95, 120),
      );
      expect([first, second]).toEqual([102, 114]);
    });
  });

  it("draws a ghost over the step's head rather than beside it at the very edge of its share", () => {
    expect(centersOf([ghost(1)], around([], 86, 118))).toEqual([106]);
  });

  it("never draws a ghost past the step's share", () => {
    const places = ghostPlaces([ghost(1, 8)], around([], 92, 118), halfSpace);
    const lefts = places.map(({ center }) => center - 6);
    expect(Math.min(...lefts)).toBeGreaterThanOrEqual(92 - 1.25);
  });

  it("shows the accidental of a ghost beside the step's heads", () => {
    const [place] = ghostPlaces([ghost(0, 8)], around(), halfSpace);
    expect(place?.showsAccidental).toBe(true);
  });

  it("draws a ghost smaller where only a smaller one clears the note before it", () => {
    const before = { left: 70, top: 45, width: 15, height: 10 };
    const [place] = ghostPlaces([ghost(1)], around([before], 85), halfSpace);
    expect(place?.size).toBe(0.85);
  });

  it("never draws a ghost smaller than 0.85 of its full size, however little room there is", () => {
    const before = { left: 70, top: 45, width: 28, height: 10 };
    const [place] = ghostPlaces([ghost(1)], around([before], 98), halfSpace);
    expect(place?.size).toBeGreaterThanOrEqual(0.85);
  });

  it("keeps a ghost's accidental clear of the signs at the start of its measure", () => {
    const [left = 0] = accidentalLeftsOf([ghost(1, 8)], atBarline(84));
    expect(left).toBeGreaterThanOrEqual(84);
  });

  it("keeps a ghost lined up with the step clear of another step's notes", () => {
    const next = { left: 104, top: 25, width: 12, height: 10 };
    const [center = 0] = centersOf([ghost(4)], around([next]));
    expect(center + 6).toBeLessThanOrEqual(104);
  });

  it("stacks ghosts a third apart before the step's heads in one column", () => {
    const [first = 0, second = 0] = centersOf([ghost(1), ghost(-1)], around());
    expect(second).toBe(first);
  });

  it("sets a ghost a second from another ghost in the next column before the step's heads, as in a chord", () => {
    const [first = 0, second = 0] = centersOf(
      [ghost(0, 8), ghost(1, 8)],
      around(),
    );
    expect(second).toBe(first - 12);
  });

  it("sets apart the accidentals of ghosts a third apart", () => {
    const [first = 0, second = 0] = accidentalLeftsOf(
      [ghost(1, 8), ghost(-1, 8)],
      around(),
    );
    expect(Math.abs(first - second)).toBeGreaterThanOrEqual(8);
  });

  it("puts every accidental before all the ghosts of the step", () => {
    const [first = 0, second = 0] = ghostPlaces(
      [ghost(0, 8), ghost(1, 8)],
      around(),
      halfSpace,
    ).map(({ accidentalLeft }) => accidentalLeft ?? 0);
    expect(Math.max(first, second) + 8).toBeLessThanOrEqual(100 - gap - 24);
  });

  it("sets a ghost a second from one lined up with the step's heads beside it", () => {
    const [inLine = 0, beside = 0] = centersOf([ghost(2), ghost(3)], around());
    expect(beside).toBe(inLine - 6 - gap - 6);
  });
});

describe("ledgerLineOffsets", () => {
  it("draws no ledger line for a head within the staff", () => {
    expect(ledgerLineOffsets(4)).toEqual([]);
  });

  it("draws no ledger line for a head just above the staff", () => {
    expect(ledgerLineOffsets(-1)).toEqual([]);
  });

  it("draws a ledger line through a head on the first line above the staff", () => {
    expect(ledgerLineOffsets(-2)).toEqual([-2]);
  });

  it("draws ledger lines up to a head in a space above the staff", () => {
    expect(ledgerLineOffsets(-5)).toEqual([-2, -4]);
  });

  it("draws no ledger line for a head just below the staff", () => {
    expect(ledgerLineOffsets(9)).toEqual([]);
  });

  it("draws ledger lines down to a head below the staff", () => {
    expect(ledgerLineOffsets(13)).toEqual([10, 12]);
  });
});
