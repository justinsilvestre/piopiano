import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  BuilderLog,
  everyOfKind,
  meetingInAnyOrder,
  Revision,
} from "#state/harmonicAnalysis/engine/revision.ts";

const first = keyForTest("first", [0, undefined]);
const second = keyForTest("second", [2, undefined], ["first"]);

function revisionOf(...hypotheses: readonly Hypothesis[]) {
  return new Revision(new Map(hypotheses.map((each) => [each.id, each])));
}

describe("Revision", () => {
  describe("when a hypothesis is set again with the same content", () => {
    it("keeps the object it had", () => {
      const revision = revisionOf(first);
      revision.set(first.id, { ...first });
      expect(revision.get(first.id)).toBe(first);
    });

    it("logs no change", () => {
      const revision = revisionOf(first);
      revision.set(first.id, { ...first });
      expect(revision.changesSince(0).size).toBe(0);
    });
  });

  it("logs a change with the version from before it", () => {
    const revision = revisionOf(first);
    revision.set(first.id, { ...first, fit: 1 / 2 });
    expect(revision.changesSince(0).get(first.id)).toBe(first);
  });

  it("lists only the changes after a mark", () => {
    const revision = revisionOf(first);
    revision.set(first.id, { ...first, fit: 1 / 2 });
    const mark = revision.mark();
    revision.set(second.id, second);
    expect([...revision.changesSince(mark).keys()]).toEqual([second.id]);
  });

  it("finds the hypotheses resting on one", () => {
    expect(revisionOf(first, second).dependentsOf(first.id)).toEqual([
      second.id,
    ]);
  });

  it("forgets a dependent that no longer rests on the hypothesis", () => {
    const revision = revisionOf(first, second);
    revision.set(second.id, { ...second, restsOn: [] });
    expect(revision.dependentsOf(first.id)).toEqual([]);
  });

  it("lists the hypotheses of a kind as they are now", () => {
    const revision = revisionOf(first);
    const weaker = { ...first, fit: 1 / 2 };
    revision.ofKind("Key");
    revision.set(first.id, weaker);
    expect(revision.ofKind("Key")).toEqual([weaker]);
  });

  describe("listing the live hypotheses of a kind", () => {
    it("drops a hypothesis of the kind once it is set as no longer live", () => {
      const revision = revisionOf(first);
      revision.liveOfKind("Key");
      revision.set(first.id, { ...first, status: "Unlikely" });
      expect(revision.liveOfKind("Key")).toEqual([]);
    });

    it("keeps the list it gave when a hypothesis of another kind changes", () => {
      const revision = revisionOf(first);
      const live = revision.liveOfKind("Key");
      revision.set("chord", chordForTest("chord", [0, undefined]));
      expect(revision.liveOfKind("Key")).toBe(live);
    });
  });

  describe("when a hypothesis is settled", () => {
    const early = chordForTest("early", [0, 4]);
    const late = chordForTest("late", [4, undefined]);
    const settledOne = () => {
      const revision = revisionOf(early, late);
      revision.settle([early.id]);
      return new Revision(revision);
    };

    it("no longer lists it", () => {
      expect(settledOne().ofKind("Chord")).toEqual([late]);
    });

    it("still finds it by its id", () => {
      expect(settledOne().get(early.id)).toBe(early);
    });

    it("finds it by place", () => {
      expect(settledOne().meeting(["Chord"], 2, 3)).toEqual([early]);
    });

    it("finds it by place among the listed ones, in the order they were first set", () => {
      expect(settledOne().meeting(["Chord"], 4, 4)).toEqual([early, late]);
    });

    it("finds it by where it begins, with the listed ones beginning there", () => {
      const revision = revisionOf(early, chordForTest("also", [0, 2]));
      revision.settle([early.id]);
      expect(revision.beginningAt("Chord", [0]).map((each) => each.id)).toEqual(
        ["early", "also"],
      );
    });

    it("finds it by place with the listed ones when their order does not matter", () => {
      const found = meetingInAnyOrder(settledOne(), "Chord", 4, 4);
      expect(new Set(found)).toEqual(new Set([early, late]));
    });

    it("finds it near a range", () => {
      expect(settledOne().near(["Chord"], [[5, 6]], 1)).toEqual([early, late]);
    });

    it("leaves it out of what is near a range it does not reach", () => {
      expect(settledOne().near(["Chord"], [[6, 7]], 1)).toEqual([late]);
    });

    it("lists it among every hypothesis of its kind, in the order they were first set", () => {
      expect(everyOfKind(settledOne(), "Chord")).toEqual([early, late]);
    });

    it("finds a settled key by the name of its key", () => {
      const revision = revisionOf(keyForTest("old", [0, 2]));
      revision.settle(["old"]);
      expect(revision.keysNamed("C").map((each) => each.id)).toEqual(["old"]);
    });
  });

  it("starts from a revision before it without changing that one", () => {
    const before = revisionOf(first);
    new Revision(before).set(second.id, second);
    expect(before.dependentsOf(first.id)).toEqual([]);
  });
});

describe("BuilderLog", () => {
  it("gives a builder what changed since it last ran", () => {
    const revision = revisionOf(first);
    const log = new BuilderLog(revision, new Map());
    log.take("numerals");
    revision.set(second.id, second);
    expect([...log.take("numerals").keys()]).toEqual([second.id]);
  });

  it("does not give a builder its own hypotheses", () => {
    const revision = revisionOf(first);
    const log = new BuilderLog(revision, new Map());
    log.take("numerals");
    revision.set(second.id, second);
    log.seeOwn("numerals");
    expect(log.take("numerals").size).toBe(0);
  });

  it("passes on to the next event what a builder has not seen", () => {
    const revision = revisionOf(first);
    const log = new BuilderLog(revision, new Map());
    log.take("numerals");
    revision.set(second.id, second);
    const unseen = log.unseenAfter(["numerals"]).get("numerals");
    expect([...(unseen?.keys() ?? [])]).toEqual([second.id]);
  });
});
