import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import {
  analysisOf,
  init,
  type Model,
} from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import {
  cursorPlaceOf,
  eventCount,
  progressLine,
  unworkedLeft,
  waitingLine,
} from "#state/page/harmonicAnalysis/progress.ts";

const piece = { id: "sonatina", title: "Sonatina", composer: "Clementi" };
const opened = { kind: "Piece", piece } as const;

/** The first two measures of the Clementi example, worked out so far, of a passage of eight measures and 60 events. */
const soFar = {
  ...engineClementiSonatina(),
  events: engineClementiSonatina().events.filter((event) => event.onset < 2),
};

const analysing: Model = {
  ...init,
  source: "Passage",
  prepared: {
    kind: "Analysing",
    opened,
    events: 60,
    soFar,
  },
};

describe("progressLine", () => {
  it("says how far the analysis has come while it is worked out", () => {
    expect(progressLine(analysing)).toBe("Worked out up to measure 2 of 8.");
  });

  it("says nothing once the analysis is worked out", () => {
    expect(progressLine(init)).toBeUndefined();
  });
});

describe("eventCount", () => {
  it("counts every event of the passage while its analysis is worked out", () => {
    expect(eventCount(analysing)).toBe(60);
  });

  it("counts the events of the analysis shown otherwise", () => {
    expect(eventCount(init)).toBe(analysisOf(init).events.length);
  });

  it("leaves out the end of the music", () => {
    expect(eventCount({ ...init, source: "Engine" })).toBe(
      engineClementiSonatina().events.length - 1,
    );
  });
});

describe("cursorPlaceOf", () => {
  const engine: Model = { ...init, source: "Engine" };
  const end = engineClementiSonatina().events.length - 1;

  it("names the measure and beat of a note", () => {
    expect(cursorPlaceOf(engine).place).toBe("Measure 1, beat 1");
  });

  it("counts the notes up to a note", () => {
    expect(cursorPlaceOf(engine).count).toBe(`Note 1 of ${end}`);
  });

  it("names the end of the music", () => {
    expect(cursorPlaceOf({ ...engine, eventIndex: end }).place).toBe("End");
  });

  it("says the end comes after the last note", () => {
    expect(cursorPlaceOf({ ...engine, eventIndex: end }).count).toBe(
      "After the last note",
    );
  });
});

describe("waitingLine", () => {
  it("says the score is being read", () => {
    expect(waitingLine({ kind: "Loading", opened })).toBe("Reading the score…");
  });

  it("says the first measures are being worked out", () => {
    expect(
      waitingLine({
        kind: "Analysing",
        opened,
        events: 60,
        soFar: undefined,
      }),
    ).toBe("Working out the harmonies of the first measures…");
  });

  it("says plainly that a piece could not be analysed", () => {
    expect(
      waitingLine({ kind: "Failed", opened, reason: "Out of memory." }),
    ).toBe("Sorry, the app couldn’t work out the harmonies of this piece.");
  });
});

describe("unworkedLeft", () => {
  const placement = { lefts: [0, 10, 20, 30, 40, 50, 60, 70], width: 80 };
  const twoEvents = {
    ...soFar,
    events: soFar.events.slice(0, 2),
    scoreSteps: [1, 3, 5, 7],
  };
  const model: Model = {
    ...analysing,
    prepared: {
      kind: "Analysing",
      opened,
      events: 4,
      soFar: twoEvents,
    },
  };

  it("begins at the step of the score after the last event worked out", () => {
    expect(unworkedLeft(model, placement)).toBe(50);
  });

  it("is nowhere once the analysis is worked out", () => {
    expect(unworkedLeft(init, placement)).toBeUndefined();
  });
});
