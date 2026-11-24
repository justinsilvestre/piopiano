import { describe, expect, it } from "vitest";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const passage = observe(
  stepsOf([
    {
      at: 0,
      notes: [
        { name: "E5", length: 0.25 },
        { name: "C3", length: 0.5, hand: "LeftHand" },
      ],
    },
    { at: 0.25, notes: [{ name: "G5", length: 0.25 }] },
    { at: 0.5, notes: [{ name: "F#5", length: 0.25 }] },
  ]),
);

describe("observe", () => {
  it("numbers the notes in the order they begin, the highest first", () => {
    expect(passage.notes.map((note) => note.midi)).toEqual([76, 48, 79, 78]);
  });

  it("lists the notes struck at an event", () => {
    expect(passage.events[1]?.struckIds).toEqual([2]);
  });

  it("keeps the notes struck at each event", () => {
    expect(passage.struckByEvent[0]?.map((note) => note.id)).toEqual([0, 1]);
  });

  it("counts a held note among those sounding", () => {
    expect(passage.events[1]?.soundingIds).toEqual([2, 1]);
  });

  it("drops a note from the sounding notes once it ends", () => {
    expect(passage.events[2]?.soundingIds).toEqual([3]);
  });

  it("reads a note's pitch class from its spelling", () => {
    expect(passage.notes[3]?.pitchClass).toBe(6);
  });

  it("links each note to the next in its line", () => {
    expect(passage.nextInLine.get(0)).toBe(2);
  });

  it("weighs the downbeat above beat 2", () => {
    expect(passage.events[0]?.metricWeight).toBeGreaterThan(
      passage.events[1]?.metricWeight ?? 0,
    );
  });
});
