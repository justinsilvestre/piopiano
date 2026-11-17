import { describe, expect, it } from "vitest";
import { equals } from "#core/equals.ts";
import { noReaches } from "#state/harmonicAnalysis/engine/answerReach.ts";
import {
  changesAt,
  snapshotsOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectation.ts";
import {
  expectationChanges,
  expectationsAfter,
} from "#state/harmonicAnalysis/engine/expectations.ts";
import {
  chordsOf,
  expectationAt,
  outcomesAt,
} from "#state/harmonicAnalysis/engine/expectationsForTest.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { leadingToneRises } from "#state/harmonicAnalysis/patterns/tendency.ts";

/** C major, G⁷ with its leading tone on top and its seventh in the middle, and C major again. The B is note 3, the F note 4. */
const resolving = chordsOf([
  ["C5", "E4", "C3"],
  ["B4", "F4", "G2"],
  ["C5", "E4", "C3"],
]);
/** The same, but the F leaps up to A instead of falling to E. */
const leaping = chordsOf([
  ["C5", "E4", "C3"],
  ["B4", "F4", "G2"],
  ["G4", "A4", "C3"],
]);

const resolved = snapshotsOf(resolving);
const leapt = snapshotsOf(leaping);

const SEVENTH = "chordal-seventh-falls:chord:1:G7:4";
const LEADING_TONE = "leading-tone-rises:key:0:C:3";
/** The B heard as a neighbor tone over the opening C-major chord, a reading set aside once the chord has changed. */
const NEIGHBOR = "left:melody:3:Neighbor:3";

const open: Expectation = {
  id: "open",
  raisedBy: "key",
  presumes: [],
  ground: { kind: "Tendency", rule: leadingToneRises },
  about: { kind: "Note", noteId: 0 },
  from: 0,
  label: "B to C",
  projected: [],
  answers: [],
  droppedAt: undefined,
};
const met: Expectation = {
  ...open,
  id: "met",
  answers: [{ outcome: "Met", at: 1, by: { kind: "Note", noteId: 1 } }],
};
const heardAtSecondChord = heardUpTo(observe(stepsOf(resolving)), 1);

describe("analyse", () => {
  describe("on a dominant seventh that resolves", () => {
    it("leaves the seventh's expectation open until the next note of its line is heard", () => {
      expect(outcomesAt(resolved, 1, SEVENTH)).toEqual([]);
    });

    it("records that the seventh fell by step", () => {
      expect(outcomesAt(resolved, 2, SEVENTH)).toEqual(["Met"]);
    });

    it("names the note that answered the expectation", () => {
      expect(expectationAt(resolved, 2, SEVENTH)?.answers[0]?.by).toEqual({
        kind: "Note",
        noteId: 7,
      });
    });

    it("tells the chord that its seventh resolved", () => {
      expect(changesAt(resolved, 2, "chord:1:G7")).toContain("Resolved");
    });

    it("tells the key that its leading tone resolved", () => {
      expect(changesAt(resolved, 2, "key:0:C")).toContain("Resolved");
    });

    it("drops an expectation still open when its reading is set aside", () => {
      expect(expectationAt(resolved, 2, NEIGHBOR)?.droppedAt).toBe(2);
    });

    it("does not read ahead: cutting the passage short leaves the expectations after each event as they were", () => {
      const isSame = (cut: number) =>
        equals(
          snapshotsOf(resolving.slice(0, cut + 1)).at(-1)?.expectations,
          resolved[cut]?.expectations,
        );
      expect(resolving.map((_, cut) => isSame(cut))).toEqual([
        true,
        true,
        true,
      ]);
    });
  });

  describe("on a dominant seventh whose seventh leaps away", () => {
    it("records that the seventh went another way", () => {
      expect(outcomesAt(leapt, 2, SEVENTH)).toEqual(["GoneAgainst"]);
    });

    it("tells the chord that its seventh went another way", () => {
      expect(changesAt(leapt, 2, "chord:1:G7")).toContain("WentAnotherWay");
    });

    it("says nothing of the leading tone, which a line falling from the tonic releases", () => {
      expect(changesAt(leapt, 2, "key:0:C")).not.toContain("WentAnotherWay");
    });

    it("records that the leading tone was released", () => {
      expect(outcomesAt(leapt, 2, LEADING_TONE)).toEqual(["Released"]);
    });
  });
});

describe("expectationsAfter", () => {
  const after = expectationsAfter(
    heardAtSecondChord,
    new Map(),
    new Map([
      [open.id, open],
      [met.id, met],
    ]),
    noReaches(),
  );

  it("drops an open expectation that no hypothesis raises any longer, at the latest event", () => {
    expect(after.get(open.id)?.droppedAt).toBe(1);
  });

  it("keeps an answered expectation that no hypothesis raises any longer as it was", () => {
    expect(after.get(met.id)).toBe(met);
  });
});

describe("expectationChanges", () => {
  const changesAtEvent = (eventIndex: number) =>
    expectationChanges(new Map(), new Map([[met.id, met]]), eventIndex);

  it("tells of an answer at the event that gave it", () => {
    expect(changesAtEvent(1).map((change) => change.kind)).toEqual([
      "Resolved",
    ]);
  });

  it("tells nothing of an answer given at an earlier event", () => {
    expect(changesAtEvent(2)).toEqual([]);
  });

  it("tells nothing of an answer already known", () => {
    expect(
      expectationChanges(new Map([[met.id, met]]), new Map([[met.id, met]]), 1),
    ).toEqual([]);
  });
});
