import { describe, expect, it } from "vitest";
import { noReaches } from "#state/harmonicAnalysis/engine/expectations/answerReach.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import { ExpectationBook } from "#state/harmonicAnalysis/engine/expectations/expectationBook.ts";
import { liveOfKind } from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import {
  chordsStartingAt,
  type RaiserBySource,
  raisingOf,
} from "#state/harmonicAnalysis/engine/expectations/expectationSources.ts";
import { chordsOf } from "#state/harmonicAnalysis/engine/expectations/expectationsForTest.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { leadingToneRises } from "#state/harmonicAnalysis/patterns/tendency.ts";

const observations = observe(
  stepsOf(
    chordsOf([
      ["C5", "E4", "C3"],
      ["B4", "F4", "G2"],
      ["C5", "E4", "C3"],
    ]),
  ),
);

const KEY = keyForTest("key", [0, undefined]);

const open: Expectation = {
  id: "open",
  raisedBy: KEY.id,
  presumes: [],
  ground: { kind: "Tendency", rule: leadingToneRises },
  about: { kind: "Reading", hypothesisId: KEY.id },
  from: 0,
  label: "a cadence",
  projected: [],
  answers: [],
  droppedAt: undefined,
};
const met: Expectation = {
  ...open,
  id: "met",
  answers: [{ outcome: "Met", at: 0, by: { kind: "Note", noteId: 1 } }],
};

/** A book whose one way of raising has each live key raise the given expectations, reading the chords that begin at event 2. */
function bookRaising(expectations: readonly Expectation[]) {
  const raised: string[] = [];
  const raiser: RaiserBySource = (_heard, hypotheses) =>
    raisingOf({
      sources: liveOfKind(hypotheses, "Key"),
      raise: (key) => {
        raised.push(key.id);
        return expectations;
      },
      readsOf: () => [chordsStartingAt(2)],
    });
  return { book: new ExpectationBook([raiser]), raised };
}

function advance(
  book: ExpectationBook,
  event: number,
  hypotheses: readonly Hypothesis[],
  changed: readonly Hypothesis[] = [],
) {
  return book.advance(
    heardUpTo(observations, event),
    new Map(hypotheses.map((each) => [each.id, each])),
    noReaches(),
    new Map(changed.map((each) => [each.id, undefined])),
  );
}

describe("ExpectationBook", () => {
  describe("when the hypothesis that raised an expectation is set aside", () => {
    const setAside = { ...KEY, status: "Unlikely" as const };

    it("drops an expectation still open, at the latest event", () => {
      const { book } = bookRaising([open, met]);
      advance(book, 0, [KEY]);
      advance(book, 1, [setAside], [setAside]);
      expect(book.get(open.id)?.droppedAt).toBe(1);
    });

    it("keeps an answered expectation as it was", () => {
      const { book } = bookRaising([open, met]);
      advance(book, 0, [KEY]);
      advance(book, 1, [setAside], [setAside]);
      expect(book.get(met.id)).toBe(met);
    });
  });

  it("carries expectations over without working them out again while nothing they read has changed", () => {
    const { book, raised } = bookRaising([met]);
    advance(book, 0, [KEY]);
    advance(book, 1, [KEY]);
    expect(raised).toEqual([KEY.id]);
  });

  it("works expectations out again where a place they read has changed", () => {
    const { book, raised } = bookRaising([met]);
    const chord = chordForTest("chord", [2, undefined]);
    advance(book, 0, [KEY]);
    advance(book, 1, [KEY, chord], [chord]);
    expect(raised).toEqual([KEY.id, KEY.id]);
  });

  it("tells only of the expectations the event changed", () => {
    const { book } = bookRaising([met]);
    advance(book, 0, [KEY]);
    expect(advance(book, 1, [KEY])).toEqual([]);
  });

  describe("when the hypothesis that raised an expectation settles", () => {
    const ended = keyForTest("key", [0, 2]);

    function settledAt(event: number) {
      const { book } = bookRaising([open, met]);
      advance(book, 0, [ended]);
      const updates = book.withLapses(
        [],
        new Set([ended.id]),
        new Map([[ended.id, ended]]),
        heardUpTo(observations, event),
      );
      return { book, updates };
    }

    it("lets an expectation still waiting lapse where the hypothesis ended", () => {
      expect(settledAt(2).book.get(open.id)?.answers).toEqual([
        { outcome: "Lapsed", at: 2, by: open.about },
      ]);
    });

    it("tells of the lapse among the event's updates", () => {
      expect(settledAt(2).updates.map((each) => each.after.id)).toEqual([
        open.id,
      ]);
    });

    it("keeps an expectation a note answered as it was", () => {
      expect(settledAt(2).book.get(met.id)).toBe(met);
    });
  });

  it("lets go of the expectations of a hypothesis once it has settled", () => {
    const { book } = bookRaising([met]);
    advance(book, 0, [KEY]);
    book.settle(new Set([KEY.id]), new Map([[KEY.id, KEY]]));
    expect(book.get(met.id)).toBeUndefined();
  });
});
