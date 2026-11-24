import { describe, expect, it } from "vitest";
import { clementiSonatina as analysis } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import {
  firstEventFrom,
  onsetsOf,
} from "#state/page/harmonicAnalysis/onsets.ts";

describe("onsetsOf", () => {
  it("lists the onset of each event in order", () => {
    expect(onsetsOf(analysis)).toEqual(
      analysis.events.map((event) => event.onset),
    );
  });

  it("gives the same list each time for the same analysis", () => {
    expect(onsetsOf(analysis)).toBe(onsetsOf(analysis));
  });
});

describe("firstEventFrom", () => {
  const onsets = [0, 0.25, 0.5, 1];

  it("finds the event beginning at the time", () => {
    expect(firstEventFrom(onsets, 0.5)).toBe(2);
  });

  it("finds the first event after a time between events", () => {
    expect(firstEventFrom(onsets, 0.6)).toBe(3);
  });

  it("counts an event a hair before the time as beginning at it", () => {
    expect(firstEventFrom(onsets, 0.25 + 1 / 2048)).toBe(1);
  });

  it("gives the number of events for a time after the last one", () => {
    expect(firstEventFrom(onsets, 2)).toBe(4);
  });

  it("gives the first event for a time before all of them", () => {
    expect(firstEventFrom(onsets, -1)).toBe(0);
  });
});
