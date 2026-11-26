import { describe, expect, it } from "vitest";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { memberInBassAt } from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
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

/**
 * The labels of the bass hypotheses on the best path once the whole passage is heard, with repeats in a row left out.
 * A bass note just struck is weighed only once the next event shows how long it sounded, so each passage ends with one more event.
 */
function bestBasses(events: readonly TestEvent[]): readonly string[] {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  const labels = (snapshot.rankings.Bass?.best ?? []).map(
    (step) => snapshot.hypotheses.get(step.id)?.label ?? "",
  );
  return labels.filter((label, index) => label !== labels[index - 1]);
}

function bassLabels(snapshot: Snapshot): readonly string[] {
  return [...snapshot.hypotheses.values()]
    .filter((each) => each.kind === "Bass")
    .map((each) => each.label);
}

/** A C struck in the bass for a beat, under a melody that goes on above it while the bass rests. */
const restingBass: readonly TestEvent[] = [
  { at: 0, notes: [left("C3", 0.25), right("C5", 0.25)] },
  { at: 0.25, notes: [right("E5", 0.25)] },
  { at: 0.5, notes: [right("G4", 0.25)] },
  { at: 0.75, notes: [right("E5", 0.25)] },
];

describe("bass hypotheses heard by the engine", () => {
  it("hear a bass on through its rest, under the melody", () => {
    expect(bestBasses(restingBass)).toEqual(["C3"]);
  });

  it("hear the lowest note of an Alberti bass as the bass, and the notes above it as filling in the chord", () => {
    const alberti = ["C3", "G3", "E3", "G3", "C3", "G3", "E3", "G3"].map(
      (name, index) => ({ at: index / 8, notes: [left(name, 1 / 8)] }),
    );
    expect(bestBasses(alberti)).toEqual(["C3"]);
  });

  it("open no chord over a reading of the bass far above the bass before it", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [left("C3", 0.25), right("E4", 0.25), right("G4", 0.25)],
      },
      { at: 0.25, notes: [right("A4", 0.25), right("E5", 0.25)] },
    ];
    const snapshot = snapshotsOf(events).at(-1) as Snapshot;
    expect(snapshot.hypotheses.has("chord:1:Am/A")).toBe(false);
  });

  it("let a bass go where its line strikes a note on a beat as strong as its own", () => {
    const events: readonly TestEvent[] = [
      { at: 0.75, notes: [left("D2", 1 / 4), right("A4", 1 / 4)] },
      { at: 1, notes: [left("G2", 1 / 4), right("B4", 1 / 4)] },
    ];
    const snapshot = snapshotsOf(events).at(-1) as Snapshot;
    const d2 = [...snapshot.hypotheses.values()].find(
      (each) => each.kind === "Bass" && each.label === "D2",
    );
    expect(d2?.end).toBe(1);
  });

  it("let a bass that has stopped sounding go where its hand strikes a note of another line on a beat as strong as its own", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0.5,
        notes: [left("D3", 1 / 4), left("B3", 1 / 4), right("A4", 1 / 4)],
      },
      { at: 1, notes: [left("G3", 1 / 4), right("B4", 1 / 4)] },
    ];
    const snapshot = snapshotsOf(events).at(-1) as Snapshot;
    const d3 = [...snapshot.hypotheses.values()].find(
      (each) => each.kind === "Bass" && each.label === "D3",
    );
    expect(d3?.end).toBe(1);
  });

  it("hear each note of a bass walking in quarter notes as the bass", () => {
    const walking = ["C3", "D3", "E3", "F3"].map((name, index) => ({
      at: index / 4,
      notes: [left(name, 1 / 4), right("C5", 1 / 4)],
    }));
    const ending = { at: 1, notes: [right("C5", 1 / 4)] };
    expect(bestBasses([...walking, ending])).toEqual(["C3", "D3", "E3", "F3"]);
  });

  it("hear the bass of each block chord as the bass", () => {
    expect(
      bestBasses([
        ...chords(["G2", "D4", "G4", "B4"], ["C3", "E4", "G4", "C5"]),
        { at: 1, notes: [right("C5", 1 / 4)] },
      ]),
    ).toEqual(["G2", "C3"]);
  });

  it("open one chord over the rival readings of the bass, resting on none of them", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [left("C3", 0.25), right("E4", 0.25), right("G4", 0.25)],
      },
      { at: 0.25, notes: [left("E3", 0.25), right("A4", 0.25)] },
    ];
    const snapshot = snapshotsOf(events).at(-1) as Snapshot;
    expect(
      [...snapshot.hypotheses.values()].flatMap((each) =>
        each.kind === "Chord" &&
        each.start === 1 &&
        each.chord.root.letter === "A"
          ? [[each.id, each.restsOn]]
          : [],
      ),
    ).toEqual([["chord:1:Am", []]]);
  });

  it("open no bass from a melody note struck while the bass rests", () => {
    const snapshot = snapshotsOf(restingBass).at(-1) as Snapshot;
    expect(bassLabels(snapshot)).toEqual(["C3"]);
  });

  it("let a bass that has stopped sounding go where the line that then moves on by step begins", () => {
    const run = ["G3", "F3", "E3", "D3"].map((name, index) => ({
      at: 0.5 + index / 8,
      notes: [left(name, 1 / 8)],
    }));
    const events: readonly TestEvent[] = [
      { at: 0, notes: [left("G2", 0.25), right("D5", 0.5)] },
      ...run,
      { at: 1, notes: [left("C3", 0.25), right("C5", 0.25)] },
    ];
    const snapshot = snapshotsOf(events).at(-1) as Snapshot;
    const g2 = [...snapshot.hypotheses.values()].find(
      (each) => each.kind === "Bass" && each.label === "G2",
    );
    expect(g2?.end).toBe(1);
  });

  describe("when the bass has stopped and its hand strikes on a weaker beat", () => {
    /**
     * As at Mozart K. 283/1 m. 37: a G under IV⁶ on the downbeat, then the left hand's D chord over A on beat 2,
     * with the A in the notated voice of the chord before and the D and F♯ in another.
     */
    const blockChord: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { ...left("G3", 0.25), voice: 6 },
          { ...left("B3", 0.25), voice: 6 },
          { ...left("E4", 0.25), voice: 6 },
        ],
      },
      {
        at: 0.25,
        notes: [
          { ...left("A3", 0.5), voice: 6 },
          left("D4", 0.25),
          left("F#4", 0.25),
        ],
      },
    ];

    it("opens the chord over the lowest of its notes as it is struck", () => {
      const snapshot = snapshotsOf(blockChord).at(-1) as Snapshot;
      const chord = snapshot.hypotheses.get("chord:1:D");
      expect(chord?.kind === "Chord" && memberInBassAt(chord, 1)).toBe(2);
    });

    it("keeps the bass heard through its rest as a rival", () => {
      const snapshot = snapshotsOf(blockChord).at(-1) as Snapshot;
      expect(bassLabels(snapshot)).toEqual(["G3", "A3"]);
    });

    /** The G chord, then its hand's given note alone, F♯ unless given, on beat 2, then the bass's line struck again on the downbeat. */
    const loneNote = (at: number, name = "F#4"): readonly TestEvent[] => [
      blockChord[0] as TestEvent,
      { at, notes: [left(name, 0.25)] },
      { at: 1, notes: [left("G3", 0.25)] },
    ];

    it("hears a note it strikes alone on a beat as a rival reading of the bass", () => {
      const snapshot = snapshotsOf(loneNote(0.25)).at(-1) as Snapshot;
      expect(bassLabels(snapshot)).toContain("F♯4");
    });

    it("keeps the bass heard through its rest ahead of a member struck alone far above it", () => {
      expect(bestBasses(loneNote(0.25, "E4"))).toEqual(["G3"]);
    });

    it("opens no bass from a note struck alone between beats, as in an Alberti figure", () => {
      const snapshot = snapshotsOf(loneNote(0.125)).at(-1) as Snapshot;
      expect(bassLabels(snapshot)).not.toContain("F♯4");
    });

    it("hears a note going on by step from that rival, between beats, as a reading of the bass", () => {
      const events: readonly TestEvent[] = [
        blockChord[0] as TestEvent,
        { at: 0.25, notes: [{ ...left("C#4", 0.125), voice: 6 }] },
        { at: 0.375, notes: [{ ...left("D4", 0.125), voice: 6 }] },
        { at: 1, notes: [left("G3", 0.25)] },
      ];
      const snapshot = snapshotsOf(events).at(-1) as Snapshot;
      expect(bassLabels(snapshot)).toContain("D4");
    });
  });
});
