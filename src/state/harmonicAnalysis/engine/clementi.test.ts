/**
 * The engine on the opening of Clementi's Sonatina, Op. 36 No. 1, checked against the readings the hand-written analysis names.
 * These check that each reading is among the kept interpretations at the right moment, not that it wins: the weights are not tuned yet.
 */
import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import { analyse, type State } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotOf } from "#state/harmonicAnalysis/engine/support.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";

// The analysis takes over a second, so the tests share one run.
const observations = observe(steps);
const states = analyse(observations);

function eventAt(measure: number, beat: number): number {
  return observations.events.findIndex(
    (event) =>
      event.measureNumber === measure &&
      event.onset === event.measureStart + (beat - 1) / 4,
  );
}

const supportAt = (measure: number, beat: number, id: string) =>
  snapshotOf(states[eventAt(measure, beat)] as State).supports.get(id) ?? 0;

/** The D at measure 3, beat 2, which moves from E down to C. */
const PASSING_D = "melody:15:Passing";
/** G major beginning at the F♯ in the bass at measure 6, beat 4. */
const G_MAJOR_AT_F_SHARP = `key:${eventAt(6, 4)}:G`;

describe("analyse on the opening of Clementi's Sonatina", () => {
  it("keeps C major throughout measures 1 and 2", () => {
    const events = [1, 2, 2.5, 3, 4].flatMap((beat) => [
      eventAt(1, beat),
      eventAt(2, beat),
    ]);
    expect(
      events.every(
        (index) =>
          (snapshotOf(states[index] as State).supports.get("key:0:C") ?? 0) > 0,
      ),
    ).toBe(true);
  });

  it("does not hear the D in measure 3 as a passing tone while it sounds", () => {
    expect(supportAt(3, 2, PASSING_D)).toBe(0);
  });

  it("hears the D in measure 3 as a passing tone once the C after it is heard", () => {
    expect(supportAt(3, 2.5, PASSING_D)).toBeGreaterThan(0);
  });

  it("considers G major beginning at the F♯ as soon as the F♯ sounds", () => {
    expect(supportAt(6, 4, G_MAJOR_AT_F_SHARP)).toBeGreaterThan(0);
  });

  it("hears an authentic cadence in G major at measure 8", () => {
    expect(supportAt(8, 1, "cadence:8:Authentic:G")).toBeGreaterThan(0);
  });

  it("does not read ahead: cutting the passage short leaves every earlier state as it was", () => {
    const summary = (state: State | undefined) =>
      state?.kept.map(({ interpretation, score }) => ({
        interpretation,
        score,
      }));
    const cuts = states.map((_, index) => index).slice(0, -1);
    const mismatches = cuts.filter(
      (cut) =>
        JSON.stringify(
          summary(analyse(observe(steps.slice(0, cut + 1))).at(-1)),
        ) !== JSON.stringify(summary(states[cut])),
    );
    expect(mismatches).toEqual([]);
  }, 120_000);
});
