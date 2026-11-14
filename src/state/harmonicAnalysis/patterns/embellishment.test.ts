import { describe, expect, it } from "vitest";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { embellishmentShapeOf } from "#state/harmonicAnalysis/patterns/embellishment.ts";

/** The shape of the second note of a melody in quarter notes, with the passage heard up to `upTo`. */
function shapeOfSecond(names: readonly string[], upTo = names.length - 1) {
  const heard = heardUpTo(observe(stepsOf(melody(...names))), upTo);
  const note = heard.notes[1];
  return note === undefined ? undefined : embellishmentShapeOf(heard, note);
}

describe("embellishmentShapeOf", () => {
  it("gives a note between two others, moving by step one way, the shape of a passing tone", () => {
    expect(shapeOfSecond(["C5", "D5", "E5"])?.kind).toBe("Passing");
  });

  it("gives a note that leaves another by step and returns to it the shape of a neighbor tone", () => {
    expect(shapeOfSecond(["C5", "D5", "C5"])?.kind).toBe("Neighbor");
  });

  it("gives no shape until the note after has been heard", () => {
    expect(shapeOfSecond(["C5", "D5", "E5"], 1)).toBeUndefined();
  });

  it("gives no shape to a note left by leap", () => {
    expect(shapeOfSecond(["C5", "D5", "G5"])).toBeUndefined();
  });

  it("gives no shape to a note that turns back to a different note", () => {
    expect(shapeOfSecond(["C5", "D5", "C#5"])).toBeUndefined();
  });

  it("does not call a note on a weaker beat than the one it moves to accented", () => {
    expect(shapeOfSecond(["E5", "F5", "E5"])?.isAccented).toBe(false);
  });
});
