import { describe, expect, it } from "vitest";
import { revised } from "#state/harmonicAnalysis/engine/engine.ts";
import { noReaches } from "#state/harmonicAnalysis/engine/expectations/answerReach.ts";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import { newKeyLayer } from "#state/harmonicAnalysis/engine/layers/keys/keyLayer.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** A C held for a half note on every beat 1 and 3 of 40 measures of 4/4: event 2m is the downbeat of measure m + 1. */
const observations = observe(
  stepsOf(
    Array.from({ length: 80 }, (_, index) => ({
      at: index / 2,
      notes: [{ name: "C4", length: 0.5 }],
    })),
  ),
);

const memory = {
  unseen: new Map(),
  bestKeyIds: new Set<string>(),
  bestPhraseIds: new Set<string>(),
  bestGroupIds: new Set<string>(),
  rankingStarts: {},
  keyLayer: newKeyLayer(),
  keyRanking: undefined,
  chordPath: [],
  reaches: noReaches(),
  offersBehind: undefined,
  voices: undefined,
};

/** A chord over the first two events that no note supports, as the engine had it before the given event. */
const unsupported = chordForTest("unsupported", [0, 2]);

const revisedAt = (event: number) =>
  revised(
    heardUpTo(observations, event),
    new Map([[unsupported.id, unsupported]]),
    undefined,
    memory,
  ).hypotheses.get(unsupported.id);

describe("revised", () => {
  describe("for a hypothesis that ended within the engine's hindsight", () => {
    it("weighs it again", () => {
      expect(revisedAt(4)).not.toBe(unsupported);
    });
  });

  // Event 40 comes 48 seconds in, at 1.2 seconds a half note: the chord over the first two events ended more than 30 seconds before.
  describe("for a hypothesis that ended before the engine's hindsight", () => {
    it("leaves it as it was", () => {
      expect(revisedAt(40)).toBe(unsupported);
    });
  });
});
