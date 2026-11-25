import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
  progressionForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { rivalIndexOf } from "#state/harmonicAnalysis/engine/ranking/rivalIndex.ts";

const unlikely = (hypothesis: Hypothesis): Hypothesis => ({
  ...hypothesis,
  status: "Unlikely",
});

const eventOf = (...hypotheses: readonly Hypothesis[]) =>
  new Map(hypotheses.map((hypothesis) => [hypothesis.id, hypothesis]));

const rivalsAfter = (
  events: readonly ReadonlyMap<string, Hypothesis>[],
  id: string,
) =>
  rivalIndexOf(events, new Set(events.flatMap((each) => [...each.keys()]))).get(
    id,
  );

describe("rivalIndexOf", () => {
  it("pairs hypotheses of a layer that overlap while both are possible", () => {
    const events = [
      eventOf(keyForTest("C", [0, undefined]), keyForTest("G", [0, undefined])),
    ];
    expect(rivalsAfter(events, "C")).toEqual(["G"]);
  });

  it("keeps hypotheses as rivals after the notes set both aside", () => {
    const major = keyForTest("G", [1, undefined]);
    const minor = keyForTest("Gm", [1, undefined]);
    const events = [
      eventOf(major, minor),
      eventOf(unlikely(major), unlikely(minor)),
    ];
    expect(rivalsAfter(events, "G")).toEqual(["Gm"]);
  });

  it("pairs a hypothesis with one that only overlapped it before it was bounded", () => {
    const long = chordForTest("long", [0, undefined]);
    const short = chordForTest("short", [0, 3]);
    const events = [
      eventOf(long, short),
      eventOf({ ...long, start: 3, end: 6, status: "Ended" }, short),
    ];
    expect(rivalsAfter(events, "short")).toEqual(["long"]);
  });

  it("leaves out a hypothesis that was never possible alongside it", () => {
    const events = [
      eventOf(
        keyForTest("C", [0, undefined]),
        unlikely(keyForTest("G", [0, undefined])),
      ),
    ];
    expect(rivalsAfter(events, "C")).toEqual([]);
  });

  it("leaves out a hypothesis that the other rests on, through whatever lies between", () => {
    const events = [
      eventOf(
        keyForTest("C", [0, undefined]),
        chordForTest("chord", [0, undefined], ["C"]),
        keyForTest("G", [0, undefined], ["chord"]),
      ),
    ];
    expect(rivalsAfter(events, "G")).toEqual([]);
  });

  it("leaves out hypotheses that are not shown", () => {
    const events = [
      eventOf(keyForTest("C", [0, undefined]), keyForTest("G", [0, undefined])),
    ];
    expect(rivalIndexOf(events, new Set(["C"])).get("C")).toEqual([]);
  });

  describe("for units grouping phrases", () => {
    const groupOf = (id: string): Hypothesis =>
      ({
        ...keyForTest(id, [0, 4]),
        kind: "CadencedGroup",
        layer: "Phrase",
        cadenceIds: [],
        goal: 4,
      }) as unknown as Hypothesis;
    const progression = {
      ...keyForTest("progression", [0, 4]),
      kind: "Progression",
      layer: "Phrase",
    } as unknown as Hypothesis;
    const events = [eventOf(groupOf("one"), groupOf("other"), progression)];

    it("pairs a unit only with the other units over the same music", () => {
      expect(rivalsAfter(events, "one")).toEqual(["other"]);
    });
  });

  describe("for progressions", () => {
    const first = progressionForTest("first", [0, 8], ["I", "V", "I again"]);

    it("pairs two progressions from the same tonic", () => {
      const other = progressionForTest("other", [0, 8], ["I", "V⁷", "I again"]);
      expect(rivalsAfter([eventOf(first, other)], "first")).toEqual(["other"]);
    });

    it("leaves out a progression that begins on the tonic the other ends on", () => {
      const next = progressionForTest("next", [6, undefined], ["I again", "V"]);
      expect(rivalsAfter([eventOf(first, next)], "first")).toEqual([]);
    });
  });
});
