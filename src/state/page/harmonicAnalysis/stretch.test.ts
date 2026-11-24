import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import {
  init,
  type Model,
} from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import {
  eventsIn,
  stretchInView,
} from "#state/page/harmonicAnalysis/stretch.ts";

/** Four events, at 0, 1/4, 3/8 and 1/2 of a passage 3/4 long, written at steps 1, 3, 5 and 7, which lie at 10, 30, 50 and 70 pixels. */
const analysis = {
  ...engineClementiSonatina(),
  events: engineClementiSonatina().events.slice(0, 4),
  scoreSteps: [1, 3, 5, 7],
  length: 0.75,
};
const placement = { lefts: [0, 10, 20, 30, 40, 50, 60, 70], width: 80 };

function drawnFrom(left: number, right: number): Model {
  return {
    ...init,
    source: "Passage",
    prepared: {
      kind: "Ready",
      opened: {
        kind: "Passage",
        place: { name: "test", measure: undefined, beat: undefined },
      },
      analysis,
      seconds: 0,
    },
    placement,
    drawn: { left, right },
  };
}

describe("stretchInView", () => {
  it("is unknown before the score has said what it drew", () => {
    expect(stretchInView({ ...drawnFrom(0, 80), drawn: undefined })).toBe(
      undefined,
    );
  });

  it("is unknown before the score has placed its steps", () => {
    expect(stretchInView({ ...drawnFrom(0, 80), placement: undefined })).toBe(
      undefined,
    );
  });

  it("begins at the first event drawn at or after the left of what is drawn", () => {
    expect(stretchInView(drawnFrom(25, 80))?.start).toBe(0.25);
  });

  it("begins at the beginning when the drawing begins before the first event", () => {
    expect(stretchInView(drawnFrom(-100, 80))?.start).toBe(0);
  });

  it("begins at the end of the passage when the drawing begins after the last event", () => {
    expect(stretchInView(drawnFrom(75, 80))?.start).toBe(0.75);
  });

  it("ends where the event after the last one drawn begins", () => {
    expect(stretchInView(drawnFrom(0, 55))?.end).toBe(0.5);
  });

  it("ends at the end of the passage when the last event is drawn", () => {
    expect(stretchInView(drawnFrom(0, 1000))?.end).toBe(0.75);
  });

  it("ends at the first event when the drawing ends before it", () => {
    expect(stretchInView(drawnFrom(-100, 5))?.end).toBe(0);
  });
});

describe("eventsIn", () => {
  it("begins at the first event of the stretch", () => {
    expect(eventsIn(analysis, { start: 0.25, end: 0.5 }).from).toBe(1);
  });

  it("ends before the first event after the stretch", () => {
    expect(eventsIn(analysis, { start: 0.25, end: 0.5 }).to).toBe(3);
  });

  it("takes every event when the stretch is unknown", () => {
    expect(eventsIn(analysis, undefined)).toEqual({ from: 0, to: 4 });
  });

  it("takes the end of the music when the stretch reaches the end of the passage", () => {
    const engine = engineClementiSonatina();
    expect(eventsIn(engine, { start: 0, end: engine.length }).to).toBe(
      engine.events.length,
    );
  });
});
