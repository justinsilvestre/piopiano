import { describe, expect, it } from "vitest";
import { metronomeClicks } from "#web/bridges/metronome-clicks.ts";

const waltz = { origin: 10, beatSeconds: 0.5, beatsPerMeasure: 3 };

describe("metronomeClicks", () => {
  it("lists the beats from the given one up to the horizon", () => {
    expect(
      metronomeClicks(waltz, 0, 11).clicks.map((click) => click.at),
    ).toEqual([10, 10.5, 11]);
  });

  it("accents the first beat of each measure", () => {
    expect(
      metronomeClicks(waltz, 2, 11.5).clicks.map((click) => click.accented),
    ).toEqual([false, true]);
  });

  it("gives the beat to continue from", () => {
    expect(metronomeClicks(waltz, 0, 11).next).toBe(3);
  });

  describe("when the beat has no length", () => {
    it("lists no clicks", () => {
      expect(
        metronomeClicks({ ...waltz, beatSeconds: 0 }, 0, 11).clicks,
      ).toEqual([]);
    });
  });
});
