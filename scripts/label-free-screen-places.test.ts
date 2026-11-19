import { describe, expect, it } from "vitest";
import type { ScreenFigures } from "./label-free-screen.ts";
import { screenPlacesOf } from "./label-free-screen-places.ts";

const NONE = {
  barEvents: 0,
  hidings: [],
  rowMoves: [],
  bassDisagreements: [],
  keyDisagreements: [],
} satisfies ScreenFigures;

const placeOfEvent = (event: number) => `event ${event}`;

describe("screenPlacesOf", () => {
  it("lists the longest contradiction of the bass first", () => {
    const figures = {
      ...NONE,
      bassDisagreements: [
        { start: 3, events: 1, time: 0.25 },
        { start: 8, events: 2, time: 1 },
      ],
    };
    expect(screenPlacesOf(figures, placeOfEvent).bassDisagreements[0]).toEqual({
      place: "event 8",
      size: 1,
    });
  });

  it("lists a hiding for one event before one that lasts longer", () => {
    const figures = {
      ...NONE,
      hidings: [
        { event: 4, drawnFor: 9, isShownNext: false, isShownLater: true },
        { event: 6, drawnFor: 2, isShownNext: true, isShownLater: true },
      ],
    };
    expect(screenPlacesOf(figures, placeOfEvent).hidings[0]?.place).toBe(
      "event 6",
    );
  });

  it("leaves out a hiding of a bar that never comes back", () => {
    const figures = {
      ...NONE,
      hidings: [
        { event: 4, drawnFor: 9, isShownNext: false, isShownLater: false },
      ],
    };
    expect(screenPlacesOf(figures, placeOfEvent).hidings).toEqual([]);
  });

  it("lists a move of more rows before a move of fewer", () => {
    const figures = {
      ...NONE,
      rowMoves: [
        { event: 1, rows: 1, isOfSeveralChords: true },
        { event: 2, rows: 3, isOfSeveralChords: false },
      ],
    };
    expect(screenPlacesOf(figures, placeOfEvent).rowMoves[0]?.place).toBe(
      "event 2",
    );
  });

  it("keeps at most ten places of a check", () => {
    const runs = Array.from({ length: 12 }, (_, start) => ({
      start,
      events: 1,
      time: 0.25,
    }));
    const figures = { ...NONE, keyDisagreements: runs };
    expect(screenPlacesOf(figures, placeOfEvent).keyDisagreements).toHaveLength(
      10,
    );
  });
});
