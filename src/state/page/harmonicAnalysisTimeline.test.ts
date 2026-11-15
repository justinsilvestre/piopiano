import { describe, expect, it } from "vitest";
import { clementiSonatina as analysis } from "#state/harmonicAnalysis/clementiSonatina.ts";
import {
  type Bar,
  lanes,
  leftOf,
} from "#state/page/harmonicAnalysisTimeline.ts";

const lastEvent = analysis.events.length - 1;

function bar(
  eventIndex: number,
  id: string,
  chosenId?: string,
): Bar | undefined {
  return lanes(analysis, eventIndex, chosenId)
    .flatMap((lane) => lane.bars)
    .find((each) => each.belief.hypothesis.id === id);
}

describe("lanes", () => {
  it("ends a bar that is still going on where the music heard so far ends", () => {
    expect(bar(1, "chord-C-1")?.end).toBe(0.375);
  });

  it("puts the better supported of two overlapping hypotheses in the higher row", () => {
    expect([
      bar(lastEvent, "key-G")?.row,
      bar(lastEvent, "key-C-on")?.row,
    ]).toEqual([0, 1]);
  });

  it("says which of two rivals leads", () => {
    expect([
      bar(lastEvent, "key-G")?.leads,
      bar(lastEvent, "key-C-on")?.leads,
    ]).toEqual([true, false]);
  });

  it("marks the hypotheses the current event revised", () => {
    expect(bar(3, "chord-Am-1")?.change).toBe("Weakening");
  });

  it("leaves a hypothesis the current event did not touch unmarked", () => {
    expect(bar(4, "key-C")?.change).toBeUndefined();
  });

  it("keeps a hypothesis at the event its support falls away", () => {
    expect(bar(3, "chord-Am-1")).toBeDefined();
  });

  it("leaves out a hypothesis from the event after its support fell away", () => {
    expect(bar(4, "chord-Am-1")).toBeUndefined();
  });

  it("puts a hypothesis below a better-supported rival", () => {
    expect(bar(40, "key-G")?.row).toBe(1);
  });

  it("gives each lane as many rows as its bars need at the event", () => {
    const keyLane = lanes(analysis, 0, undefined).find(
      (lane) => lane.layer === "Key",
    );
    expect(keyLane?.rowCount).toBe(2);
  });

  describe("when a hypothesis is chosen", () => {
    it("marks what it depends on as supporting it", () => {
      expect(bar(lastEvent, "key-G", "numeral-I-8")?.emphasis).toBe(
        "Supporting",
      );
    });

    it("marks its rivals", () => {
      expect(bar(lastEvent, "numeral-V-8", "numeral-I-8")?.emphasis).toBe(
        "Rival",
      );
    });

    it("sets unrelated hypotheses aside", () => {
      expect(bar(lastEvent, "phrase-1", "numeral-I-8")?.emphasis).toBe("Aside");
    });

    it("leaves every bar plain while the chosen hypothesis is not proposed yet", () => {
      expect(bar(0, "key-C", "numeral-I-8")?.emphasis).toBe("Plain");
    });
  });
});

describe("leftOf", () => {
  const placement = {
    lefts: analysis.events.map((_, index) => index * 10),
    width: 1000,
  };

  it("gives the position of the step heard at a time", () => {
    expect(leftOf(analysis, placement, 1)).toBe(50);
  });

  it("gives the right edge for the end of the passage", () => {
    expect(leftOf(analysis, placement, analysis.length)).toBe(1000);
  });
});
