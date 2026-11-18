import { describe, expect, it } from "vitest";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { PhraseHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  chordStage,
  noteCostOf,
  phraselessCostAt,
  phraseStage,
} from "#state/harmonicAnalysis/engine/hypothesisCosts.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";
import {
  phrase,
  phraseBegun,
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
