import { describe, expect, it } from "vitest";
import { clementiSonatina as analysis } from "#state/harmonicAnalysis/clementiSonatina.ts";
import {
  type Bar,
  eventsWithin,
  lanes,
} from "#state/page/harmonicAnalysisTimeline.ts";

const lastEvent = analysis.events.length - 1;
const whole = { start: 0, end: analysis.length };
/** Measures 5 to 8, as if only they were drawn. */
const secondPhrase = { start: 4, end: 8 };

function bar(
  eventIndex: number,
  id: string,
  chosenId?: string,
): Bar | undefined {
  return lanes(analysis, { eventIndex, span: whole }, chosenId)
    .flatMap((lane) => lane.bars)
    .find((each) => each.belief.hypothesis.id === id);
}

function barInSecondPhrase(id: string): Bar | undefined {
  return lanes(
    analysis,
    { eventIndex: lastEvent, span: secondPhrase },
    undefined,
  )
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
    expect(bar(4, "chord-Am-1")?.change).toBeUndefined();
  });

  it("gives each lane the same number of rows at every event", () => {
    const rowCounts = (eventIndex: number) =>
      lanes(analysis, { eventIndex, span: whole }, undefined).map(
        (lane) => lane.rowCount,
      );
    expect(rowCounts(0)).toEqual(rowCounts(lastEvent));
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

describe("lanes for a stretch of the music", () => {
  it("leaves out a hypothesis about music before the stretch", () => {
    expect(barInSecondPhrase("chord-C-1")).toBeUndefined();
  });

  it("starts a bar that begins before the stretch at the stretch's start", () => {
    expect(barInSecondPhrase("key-C")).toMatchObject({
      start: 4,
      startsEarlier: true,
    });
  });

  it("does not say so of a bar that begins within the stretch", () => {
    expect(barInSecondPhrase("key-G")?.startsEarlier).toBe(false);
  });

  it("ends a bar that runs on after the stretch at the stretch's end", () => {
    const firstMeasures = lanes(
      analysis,
      { eventIndex: lastEvent, span: { start: 0, end: 2 } },
      undefined,
    ).flatMap((lane) => lane.bars);
    expect(
      firstMeasures.find((each) => each.belief.hypothesis.id === "key-C"),
    ).toMatchObject({ end: 2, endsLater: true });
  });
});

describe("lanes with a reading", () => {
  it("sets aside the bars the reading leaves out", () => {
    const [keyLane] = lanes(
      analysis,
      { eventIndex: lastEvent, span: whole },
      undefined,
      new Set(["key-G"]),
    ).filter((lane) => lane.layer === "Key");
    expect(
      keyLane?.bars.map((each) => [each.belief.hypothesis.id, each.emphasis]),
    ).toContainEqual(["key-C-on", "Aside"]);
  });

  it("gives a bar the same standing whatever stretch is in view", () => {
    expect(barInSecondPhrase("key-G")?.leads).toBe(
      bar(lastEvent, "key-G")?.leads,
    );
  });
});

describe("eventsWithin", () => {
  it("gives the first event of a stretch and the first after it", () => {
    expect(eventsWithin(analysis, { start: 1, end: 2 })).toEqual([5, 10]);
  });

  it("ends with the number of events for a stretch that reaches the end", () => {
    expect(eventsWithin(analysis, secondPhrase)[1]).toBe(
      analysis.events.length,
    );
  });
});
