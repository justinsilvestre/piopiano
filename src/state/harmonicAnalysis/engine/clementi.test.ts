/**
 * The engine on the opening of Clementi's Sonatina, Op. 36 No. 1, checked against the hypotheses the hand-written analysis names:
 * each is held by some consistent interpretation at the right moment, with the support its pattern's definition gives it.
 */
import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";

// The analysis takes many seconds, so the tests share one run, of the passage up to the downbeat of measure 8.
const observations = observe(steps.slice(0, 46));
const snapshots = analyse(observations);

function eventAt(measure: number, beat: number): number {
  return observations.events.findIndex(
    (event) =>
      event.measureNumber === measure &&
      event.onset === event.measureStart + (beat - 1) / 4,
  );
}

const isPossibleAt = (measure: number, beat: number, id: string) =>
  snapshots[eventAt(measure, beat)]?.hypotheses.has(id) ?? false;

const supportAt = (measure: number, beat: number, id: string) =>
  snapshots[eventAt(measure, beat)]?.hypotheses.get(id)?.support;

/** The D at measure 3, beat 2, which moves from E down to C. */
const PASSING_D = "melody:15:Passing";

describe("analyse on the opening of Clementi's Sonatina", () => {
  it("keeps C major possible throughout measures 1 and 2", () => {
    const places = [1, 2, 2.5, 3, 4].flatMap(
      (beat) =>
        [
          [1, beat],
          [2, beat],
        ] as const,
    );
    expect(
      places.filter(
        ([measure, beat]) =>
          eventAt(measure, beat) >= 0 &&
          !isPossibleAt(measure, beat, "key:0:C"),
      ),
    ).toEqual([]);
  });

  it("gives the D in measure 3 two thirds of a passing tone's support while it sounds", () => {
    expect(supportAt(3, 2, PASSING_D)).toBeCloseTo(2 / 3);
  });

  it("gives the D in measure 3 full support as a passing tone once the C after it is heard", () => {
    expect(supportAt(3, 2.5, PASSING_D)).toBe(1);
  });

  it("gives C major less support once the F♯ is heard", () => {
    expect(supportAt(6, 4, "key:0:C") ?? 1).toBeLessThan(
      supportAt(6, 3, "key:0:C") ?? 0,
    );
  });

  it("considers G major beginning at the F♯", () => {
    expect(isPossibleAt(6, 4, `key:${eventAt(6, 4)}:G`)).toBe(true);
  });

  it("considers an authentic cadence in G major at measure 8", () => {
    expect(isPossibleAt(8, 1, "cadence:8:Authentic:G")).toBe(true);
  });
});
