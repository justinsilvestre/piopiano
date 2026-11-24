import { describe, expect, it } from "vitest";
import { labelsOf } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type {
  TestEvent,
  TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** The patterns of the embellishing tones heard once the whole passage is heard, by id. */
function tonePatternsIn(events: readonly TestEvent[]): readonly string[] {
  const snapshot = snapshotsOf(events).at(-1);
  return [...(snapshot?.hypotheses.values() ?? [])].flatMap((each) =>
    each.kind === "Embellishment" && each.status === "Ended"
      ? [each.pattern.id]
      : [],
  );
}

/** C major in the left hand for a whole note, with a melody above it. */
const overC = (...melody: readonly string[]): readonly TestEvent[] =>
  melody.map((name, index) => ({
    at: index / 8,
    notes:
      index === 0
        ? [left("C3", 1), left("G3", 1), right(name, 1 / 8)]
        : [right(name, 1 / 8)],
  }));

describe("embellishing figures heard by the engine", () => {
  it("names a tone reached by step and left by leap the other way an escape tone", () => {
    expect(tonePatternsIn(overC("C5", "D5", "B4", "C5", "E5"))).toContain(
      "escape-tone",
    );
  });

  it("names a tone reached by leap as a chord begins and left by step an appoggiatura", () => {
    const events: readonly TestEvent[] = [
      { at: 0, notes: [left("G2", 0.5), right("D4", 0.5), right("B4", 0.5)] },
      { at: 0.5, notes: [left("C3", 1), right("E4", 1), right("F5", 0.25)] },
      { at: 0.75, notes: [right("E5", 0.75)] },
    ];
    expect(tonePatternsIn(events)).toContain("appoggiatura");
  });

  it("hears an escape tone and an appoggiatura around C as a neighbor group", () => {
    expect(labelsOf(overC("C5", "D5", "B4", "C5", "E5"), "Figure")).toContain(
      "NG",
    );
  });

  it("hears a chain of 7–6 suspensions", () => {
    const events: readonly TestEvent[] = [
      { at: 0, notes: [left("A2", 0.5), right("E4", 0.5), right("C5", 0.75)] },
      { at: 0.5, notes: [left("D3", 0.5), right("F4", 0.5)] },
      { at: 0.75, notes: [right("B4", 0.5)] },
      { at: 1, notes: [left("C3", 0.5), right("E4", 0.5)] },
      { at: 1.25, notes: [right("A4", 0.25)] },
    ];
    expect(labelsOf(events, "Figure")).toContain("Sus chain");
  });

  it("hears a bass held under a new chord and falling by step as a bass suspension", () => {
    const events: readonly TestEvent[] = [
      { at: 0, notes: [left("C3", 0.75), right("E4", 0.5), right("G4", 0.5)] },
      {
        at: 0.5,
        notes: [right("D4", 0.5), right("G4", 0.5), right("B4", 0.5)],
      },
      { at: 0.75, notes: [left("B2", 0.25)] },
    ];
    expect(labelsOf(events, "Figure")).toContain("2–3");
  });

  it("hears a bass leaping to a note of the next chord and leaping on as a free anticipation", () => {
    const events: readonly TestEvent[] = [
      { at: 0, notes: [left("G2", 0.25), right("D4", 0.5), right("B4", 0.5)] },
      { at: 0.25, notes: [left("C3", 0.25)] },
      { at: 0.5, notes: [left("G2", 0.5), right("E4", 0.5), right("C5", 0.5)] },
    ];
    expect(labelsOf(events, "Figure")).toContain("Ant (free)");
  });

  it("hears C held over E in the bass and falling to B as a consonant suspension", () => {
    const events: readonly TestEvent[] = [
      { at: 0, notes: [left("A2", 0.5), left("E3", 0.5), right("C5", 0.75)] },
      { at: 0.5, notes: [left("E3", 0.5), left("G#3", 0.5), left("B3", 0.5)] },
      { at: 0.75, notes: [right("B4", 0.25)] },
    ];
    expect(labelsOf(events, "Figure")).toContain("Sus (consonant)");
  });
});
