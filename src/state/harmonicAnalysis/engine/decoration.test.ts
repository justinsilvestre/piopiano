import { describe, expect, it } from "vitest";
import {
  approachOver,
  isLeftWell,
} from "#state/harmonicAnalysis/engine/decoration.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

const C_MAJOR = [0, 4, 7];

/** How the last note of the melody is reached over a C-major chord, with nothing pending before it. */
function approachOfLast(...names: readonly string[]) {
  const observations = observe(stepsOf(melody(...names)));
  const heard = heardUpTo(observations, names.length - 1);
  const note = heard.notes.at(-1);
  return note === undefined
    ? undefined
    : approachOver(heard, note, C_MAJOR, []);
}

describe("approachOver", () => {
  it("accepts a note reached by step from a member", () => {
    expect(approachOfLast("C5", "D5")?.isFromMember).toBe(true);
  });

  it("rejects a note reached by leap", () => {
    expect(approachOfLast("C5", "A5")).toBeUndefined();
  });

  it("rejects a note reached by step from a note outside the chord with nothing pending", () => {
    expect(approachOfLast("A5", "B5")).toBeUndefined();
  });
});

describe("isLeftWell", () => {
  const observations = observe(stepsOf(melody("C5", "D5", "E5", "C5", "G5")));
  const heard = heardUpTo(observations, 4);
  const [c, d, e, lowC, g] = heard.notes;
  const pending =
    c !== undefined && d !== undefined
      ? approachOver(heardUpTo(observations, 1), d, C_MAJOR, [])
      : undefined;

  it("accepts going on by step in the same direction", () => {
    expect(pending && e && isLeftWell(pending, e, true)).toBe(true);
  });

  it("accepts returning by step to the member it left", () => {
    expect(pending && lowC && isLeftWell(pending, lowC, true)).toBe(true);
  });

  it("rejects leaving by leap", () => {
    expect(pending && g && isLeftWell(pending, g, true)).toBe(false);
  });
});
