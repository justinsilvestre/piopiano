import { describe, expect, it } from "vitest";
import {
  approachOver,
  isLeftWell,
  pendingWithinReach,
} from "#state/harmonicAnalysis/engine/decoration.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

const C_MAJOR = [0, 4, 7];

/** How the last note of the melody is reached over a C-major chord, with nothing pending before it. */
function approachOfLast(names: readonly string[], isAtChordStart = false) {
  const observations = observe(stepsOf(melody(...names)));
  const heard = heardUpTo(observations, names.length - 1);
  const note = heard.notes.at(-1);
  return note === undefined
    ? undefined
    : approachOver(heard, note, C_MAJOR, [], isAtChordStart);
}

/** Whether the second note of the melody, pending over a C-major chord, is left well by the third. */
function isSecondLeftWell(names: readonly string[], isAtChordStart = false) {
  const observations = observe(stepsOf(melody(...names)));
  const [, second, third] = heardUpTo(observations, 2).notes;
  const pending =
    second === undefined
      ? undefined
      : approachOver(
          heardUpTo(observations, 1),
          second,
          C_MAJOR,
          [],
          isAtChordStart,
        );
  return (
    pending !== undefined &&
    third !== undefined &&
    isLeftWell(pending, third, C_MAJOR.includes(third.pitchClass))
  );
}

describe("approachOver", () => {
  it("accepts a note reached by step from a member", () => {
    expect(approachOfLast(["C5", "D5"])?.isFromMember).toBe(true);
  });

  it("accepts a note reached by leap as the chord arrives", () => {
    expect(approachOfLast(["C5", "A5"], true)?.approach).toBe("Leap");
  });

  it("rejects a note reached by leap after the chord arrives", () => {
    expect(approachOfLast(["C5", "A5"])).toBeUndefined();
  });

  it("rejects a note reached by step from a note outside the chord with nothing pending", () => {
    expect(approachOfLast(["A5", "B5"])).toBeUndefined();
  });

  it("accepts a repeated note outside the chord as the chord arrives", () => {
    expect(approachOfLast(["D5", "D5"], true)?.approach).toBe("CommonTone");
  });

  it("rejects a repeated note outside the chord after the chord arrives", () => {
    expect(approachOfLast(["D5", "D5"])).toBeUndefined();
  });
});

describe("isLeftWell", () => {
  it("accepts going on by step in the same direction", () => {
    expect(isSecondLeftWell(["C5", "D5", "E5"])).toBe(true);
  });

  it("accepts returning by step to the member it left", () => {
    expect(isSecondLeftWell(["C5", "D5", "C5"])).toBe(true);
  });

  it("accepts leaving by leap after a step, as an incomplete neighbor", () => {
    expect(isSecondLeftWell(["C5", "D5", "A5"])).toBe(true);
  });

  it("accepts leaving by common tone after a step, as an anticipation", () => {
    expect(isSecondLeftWell(["C5", "D5", "D5"])).toBe(true);
  });

  it("rejects leaving a leap by another leap", () => {
    expect(isSecondLeftWell(["C5", "A5", "E5"], true)).toBe(false);
  });

  it("accepts a repeated note at the chord's start resolving down by step to a member", () => {
    expect(isSecondLeftWell(["F5", "F5", "E5"], true)).toBe(true);
  });

  it("rejects a repeated note at the chord's start resolving by step to a note outside the chord", () => {
    expect(isSecondLeftWell(["A5", "A5", "B5"], true)).toBe(false);
  });
});

describe("pendingWithinReach", () => {
  const pending = approachOfLast(["C5", "D5"]);
  const waiting = pending === undefined ? [] : [pending];
  const reachEndingAt = (end: number | undefined) => () => ({ end });

  it("keeps the notes pending while their reach has not passed", () => {
    expect(pendingWithinReach(waiting, reachEndingAt(undefined), 5)).toBe(
      waiting,
    );
  });

  it("keeps the notes pending at the events before their reach's end", () => {
    expect(pendingWithinReach(waiting, reachEndingAt(5), 4)).toBe(waiting);
  });

  it("lets the notes pending lapse at the end of their reach", () => {
    expect(pendingWithinReach(waiting, reachEndingAt(5), 5)).toEqual([]);
  });
});
