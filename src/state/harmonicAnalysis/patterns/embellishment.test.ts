import { describe, expect, it } from "vitest";
import {
  chord,
  contextFor,
  span,
} from "#state/harmonicAnalysis/engine/contextForTest.ts";
import { melody } from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { embellishmentOf } from "#state/harmonicAnalysis/patterns/embellishment.ts";

const overC = [span(0, chord("C"))];

/** How the note struck at the given event is heard, with the passage heard up to `upTo`, all over a C-major harmony. */
function kindOf(
  names: readonly string[],
  eventIndex: number,
  upTo = names.length - 1,
) {
  const context = contextFor(melody(...names), overC, upTo);
  const note = context.heard.notes[eventIndex];
  return note === undefined ? undefined : embellishmentOf(context, note).kind;
}

describe("embellishmentOf", () => {
  it("hears a note between two chord tones, moving by step one way, as a passing tone", () => {
    expect(kindOf(["C5", "D5", "E5"], 1)).toBe("Passing");
  });

  it("leaves a note approached by step open until the next note is heard", () => {
    expect(kindOf(["C5", "D5", "E5"], 1, 1)).toBe("Open");
  });

  it("hears a note that steps away and back as a neighbor tone", () => {
    expect(kindOf(["C5", "D5", "C5"], 1)).toBe("Neighbor");
  });

  it("hears two passing tones in a row filling a fourth", () => {
    expect(kindOf(["C5", "B4", "A4", "G4"], 1)).toBe("Passing");
  });

  it("leaves a note left by leap unexplained", () => {
    expect(kindOf(["C5", "D5", "G5"], 1)).toBe("Unexplained");
  });

  it("leaves a note approached by leap unexplained", () => {
    expect(kindOf(["G4", "D5", "E5"], 1)).toBe("Unexplained");
  });

  it("calls a neighbor tone on a stronger beat than the note it returns to accented", () => {
    const context = contextFor(
      [
        { at: 0.75, notes: [{ name: "C5", length: 0.25 }] },
        { at: 1, notes: [{ name: "B4", length: 0.125 }] },
        { at: 1.125, notes: [{ name: "C5", length: 0.125 }] },
      ],
      overC,
    );
    const note = context.heard.notes[1];
    const embellishment = note && embellishmentOf(context, note);
    expect(embellishment?.kind === "Neighbor" && embellishment.isAccented).toBe(
      true,
    );
  });
});
