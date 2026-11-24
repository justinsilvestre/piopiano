import { describe, expect, it } from "vitest";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { PhraseHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { cadencedGroupConditions } from "#state/harmonicAnalysis/engine/layers/phrases/groupingLevels.ts";
import {
  phraseConditions,
  typicalityCost,
} from "#state/harmonicAnalysis/engine/layers/phrases/phraseHypotheses.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import {
  chordStage,
  noteCostOf,
  POSTCADENTIAL_ENTRY,
  phraselessCostAt,
  phraseStage,
} from "#state/harmonicAnalysis/engine/ranking/hypothesisCosts.ts";
import {
  cadencedGroup,
  closingSection,
  phrase,
  phraseBegun,
  standingOnTheDominant,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

/** A C repeated in quarter notes for two measures of 4/4 and the downbeat after them. */
const quarters: readonly TestEvent[] = Array.from(
  { length: 9 },
  (_, index) => ({
    at: index / 4,
    notes: [{ name: "C5", length: 1 / 4 }],
  }),
);

function heardAll(events: readonly TestEvent[]) {
  const observations = observe(stepsOf(events));
  return heardUpTo(observations, observations.events.length - 1);
}

/** A phrase from the start of the passage whose goal is the event given, still going on. */
const phraseTo = (goal: number): PhraseHypothesis => ({
  kind: "Phrase",
  id: `phrase:0:${goal}`,
  layer: "Phrase",
  label: "Phrase",
  claim: "",
  pattern: phrase,
  start: 0,
  end: undefined,
  status: "Open",
  fit: 1,
  restsOn: [],
  reasons: [],
  cadenceIds: [],
  goal,
});

describe("phraseStage", () => {
  const heard = heardAll(quarters);
  /** The phrase's goal is the downbeat of the second measure. */
  const stage = phraseStage(heard, phraseTo(4));

  it("costs a path nothing at the events up to the phrase's goal", () => {
    expect([1, 2, 3, 4].map((event) => stage.costAt(event))).toEqual([
      0, 0, 0, 0,
    ]);
  });

  it("costs a path as much after the goal as a phrase under way costs it there", () => {
    const underWay = phraseStage(heard, {
      ...phraseTo(0),
      id: "phrase-begun:0",
      pattern: phraseBegun,
    });
    expect(stage.costAt(6)).toBe(underWay.costAt(6));
  });

  it("costs a path less for a measure of a phrase under way than for a measure outside any phrase", () => {
    const underWay = phraseStage(heard, {
      ...phraseTo(0),
      id: "phrase-begun:0",
      pattern: phraseBegun,
    });
    const measure = [1, 2, 3, 4].reduce(
      (sum, event) => sum + underWay.costAt(event),
      0,
    );
    expect(measure).toBeLessThan(4 * phraselessCostAt());
  });

  it("costs a phrase ending only with an interior cadence as much more as a phrase holding another cadence inside it", () => {
    const failing = (condition: string) =>
      phraseStage(heard, {
        ...phraseTo(4),
        reasons: [{ condition, isMet: false, noteIds: [] }],
      }).entryCost;
    expect(failing(phraseConditions.structuralGoal)).toBe(
      failing(phraseConditions.noCadenceInside),
    );
  });

  describe("once the goal's chord has ended", () => {
    /** The phrase's goal is the downbeat of the second measure, and its chord ends two beats later. */
    const ended = phraseStage(heard, {
      ...phraseTo(4),
      end: 6,
      status: "Ended",
    });

    it("costs a path nothing at the events after the goal, since the next phrase may follow straight on", () => {
      expect(ended.costAt(5)).toBe(0);
    });

    it("costs a path that goes on to no other phrase as much as the event after the goal costs outside any phrase", () => {
      expect(ended.gapCostAfter).toBeCloseTo(phraselessCostAt());
    });
  });
});

describe("phraseStage of a phrase under way", () => {
  /** A C repeated in quarter notes for ten measures of 4/4 and the downbeat after them. */
  const heard = heardAll(
    Array.from({ length: 41 }, (_, index) => ({
      at: index / 4,
      notes: [{ name: "C5", length: 1 / 4 }],
    })),
  );
  const underWay = phraseStage(heard, {
    ...phraseTo(0),
    id: "phrase-begun:0",
    pattern: phraseBegun,
  });
  /** The downbeat of the ninth measure, the first event of the phrase beyond eight measures. */
  const ninth = 32;

  it("costs a path for going on into a ninth measure as much more as a phrase of nine measures costs for its length", () => {
    expect(underWay.costAt(ninth)).toBeCloseTo(
      underWay.costAt(ninth - 1) + typicalityCost(heard, 0, ninth),
    );
  });

  it("costs a path up to an event as much as at each event after its start before it", () => {
    const added = Array.from({ length: 39 }, (_, index) =>
      underWay.costAt(index + 1),
    ).reduce((sum, cost) => sum + cost, 0);
    expect(underWay.costBefore?.(40)).toBeCloseTo(added);
  });
});

describe("phraseStage of a cadenced group", () => {
  const heard = heardAll(quarters);
  const groupTo = (goal: number, reasons: PhraseHypothesis["reasons"]) =>
    phraseStage(heard, {
      ...phraseTo(goal),
      kind: "CadencedGroup",
      id: `cadenced-group:0:${goal}`,
      pattern: cadencedGroup,
      reasons,
    });
  const failing = (condition: string) => [
    { condition, isMet: false, noteIds: [] },
  ];

  it("costs a group holding a structural cadence inside it as much more as a phrase holding a cadence inside it", () => {
    expect(
      groupTo(4, failing(cadencedGroupConditions.noCadenceInside)).entryCost,
    ).toBe(
      phraseStage(heard, {
        ...phraseTo(4),
        reasons: failing(phraseConditions.noCadenceInside),
      }).entryCost,
    );
  });

  it("charges a group nothing for the phrases' condition of a structural goal, since its goal is structural by definition", () => {
    expect(groupTo(4, failing(phraseConditions.structuralGoal)).entryCost).toBe(
      typicalityCost(heard, 0, 4),
    );
  });
});

describe("phraseStage of a closing section", () => {
  const heard = heardAll(quarters);
  const closing = phraseStage(
    heard,
    {
      ...phraseTo(2),
      kind: "CadencedGroup",
      id: "closing-section:1:2",
      pattern: closingSection,
      start: 1,
      follows: "perfect",
    },
    (id) => (id === "group" ? ["perfect"] : ["half"]),
  );

  it("costs a closing section its entry cost alone, whatever its length", () => {
    expect(closing.entryCost).toBe(POSTCADENTIAL_ENTRY);
  });

  it("is taken up only straight after another unit", () => {
    expect(closing.isTakenUpOnlyAfterAnother).toBe(true);
  });

  it("costs nothing to take up after a unit ending with the perfect authentic cadence it follows", () => {
    expect(closing.linkCostAfter?.("group")).toBe(0);
  });

  it("cannot be taken up after a unit ending with another cadence", () => {
    expect(closing.linkCostAfter?.("other")).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("phraseStage of a standing on the dominant", () => {
  const heard = heardAll(quarters);
  const standing = phraseStage(
    heard,
    {
      ...phraseTo(2),
      kind: "CadencedGroup",
      id: "standing-on-the-dominant:1:2",
      pattern: standingOnTheDominant,
      start: 1,
      follows: "half",
    },
    (id) => (id === "group" ? ["half"] : ["perfect"]),
  );

  it("costs a standing on the dominant its entry cost alone, whatever its length", () => {
    expect(standing.entryCost).toBe(POSTCADENTIAL_ENTRY);
  });

  it("costs nothing to take up after a unit ending with the half cadence it follows", () => {
    expect(standing.linkCostAfter?.("group")).toBe(0);
  });

  it("cannot be taken up after a unit ending with another cadence", () => {
    expect(standing.linkCostAfter?.("other")).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("chordStage", () => {
  const heard = heardAll(quarters);
  const doubted = (doubts: readonly number[]) => ({
    ...chordForTest("chord:0:C", [0, undefined]),
    doubts,
  });
  const costAtStart = (doubts: readonly number[]) =>
    chordStage(heard, doubted(doubts), new Set()).costAt(0);

  it("charges a chord one change of chord on its downbeat for each doubt standing as it begins", () => {
    expect(costAtStart([1, 2]) - costAtStart([])).toBe(2);
  });
});

describe("noteCostOf", () => {
  /** A B falling to A in quarter notes, heard to the A. */
  const heard = heardAll([
    { at: 0, notes: [{ name: "B4", length: 1 / 4 }] },
    { at: 1 / 4, notes: [{ name: "A4", length: 1 / 4 }] },
  ]);
  const [b] = heard.notes;

  it("charges a major seventh as much as a note outside the chord", () => {
    if (b === undefined) throw new Error("No B heard.");
    expect(noteCostOf(heard, chord("C", "MajorSeventh"), b)).toBe(
      noteCostOf(heard, chord("C"), b),
    );
  });
});
