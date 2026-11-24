import { describe, expect, it } from "vitest";
import type {
  HypothesisChange,
  HypothesisChangeKind,
} from "#state/harmonicAnalysis/engine/changes.ts";
import { dependenceConditions } from "#state/harmonicAnalysis/engine/dependence.ts";
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Reason } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { evidenceOf } from "#state/harmonicAnalysis/engine/output/toEvidence.ts";
import { likelihoodConditions } from "#state/harmonicAnalysis/engine/ranking/likelihoodChanges.ts";
import { unlikelyConditions } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";

const reason = (condition: string, isMet: boolean): Reason => ({
  condition,
  isMet,
  noteIds: [],
});

const finding = (sentence: string, isMet: boolean): Reason => ({
  ...reason(sentence, isMet),
  isFinding: true,
});

const change = (
  kind: HypothesisChangeKind,
  ...reasons: readonly Reason[]
): HypothesisChange => ({
  hypothesisId: "numeral",
  kind,
  reasons,
});

const unlikelyKey = {
  ...keyForTest("key", [0, undefined]),
  status: "Unlikely",
} as const;

describe("evidenceOf", () => {
  describe("for a condition of the pattern's definition", () => {
    it("says whether the notes meet it", () => {
      const opened = change("Opened", reason("Its members sound.", true));
      expect(evidenceOf(opened, [])).toEqual([
        { kind: "Condition", condition: "Its members sound.", isMet: true },
      ]);
    });

    it("says that the music may still meet it", () => {
      const waiting = { ...reason("It resolves.", false), isPending: true };
      expect(evidenceOf(change("Opened", waiting), [])[0]).toMatchObject({
        isPending: true,
      });
    });

    it("leaves it out of an ending when the notes meet it", () => {
      const ended = change("Bounded", reason("Its members sound.", true));
      expect(evidenceOf(ended, [])).toEqual([]);
    });

    it("keeps it in an ending when the notes no longer meet it", () => {
      const ended = change("Bounded", reason("Its notes decorate it.", false));
      expect(evidenceOf(ended, [])).toHaveLength(1);
    });

    it("leaves it out of a closing when the notes meet it", () => {
      const closed = change("Closed", reason("Its members sound.", true));
      expect(evidenceOf(closed, [])).toEqual([]);
    });
  });

  describe("for a hypothesis that gained or lost against its rivals", () => {
    it("states what was found when it gained", () => {
      const risen = change(
        "Strengthened",
        finding(likelihoodConditions.ranked, true),
      );
      expect(evidenceOf(risen, [])).toEqual([
        { kind: "Finding", finding: likelihoodConditions.ranked },
      ]);
    });

    it("states the finding the engine gives when it lost, such as the note that told against it", () => {
      const fallen = change(
        "Weakened",
        finding("The F♯ lies outside its scale.", false),
      );
      expect(evidenceOf(fallen, [])).toEqual([
        { kind: "Finding", finding: "The F♯ lies outside its scale." },
      ]);
    });

    it("states why a span ended, even though the finding speaks of nothing the notes fail", () => {
      const ended = change(
        "Bounded",
        finding("It ends where the C begins.", false),
      );
      expect(evidenceOf(ended, [])).toEqual([
        { kind: "Finding", finding: "It ends where the C begins." },
      ]);
    });

    it("states why its rivals outrank it", () => {
      const outranked = change(
        "Outranked",
        finding(unlikelyConditions.Chord, false),
      );
      expect(evidenceOf(outranked, [])).toEqual([
        { kind: "Finding", finding: unlikelyConditions.Chord },
      ]);
    });
  });

  describe("for a hypothesis that follows what it rests on", () => {
    it("names the hypothesis the engine says it followed", () => {
      const followed = change("Weakened", {
        ...finding(likelihoodConditions.restingFallen, false),
        via: "key",
      });
      expect(evidenceOf(followed, [])).toEqual([
        {
          kind: "Finding",
          finding: "What it rests on has become less likely.",
          via: "key",
        },
      ]);
    });

    it("names the hypothesis that became unlikely under it", () => {
      const fallen = change(
        "Outranked",
        finding(dependenceConditions.Unlikely, false),
      );
      expect(evidenceOf(fallen, [unlikelyKey])[0]).toMatchObject({
        via: "key",
      });
    });

    it("names no hypothesis when none under it changed", () => {
      const fallen = change(
        "Outranked",
        finding(dependenceConditions.Unlikely, false),
      );
      expect(evidenceOf(fallen, [])).toEqual([
        { kind: "Finding", finding: dependenceConditions.Unlikely },
      ]);
    });
  });
});
