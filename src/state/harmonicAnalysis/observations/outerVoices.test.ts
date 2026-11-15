import { describe, expect, it } from "vitest";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** A bass C struck for a beat on the downbeat, with a melody going on above it after it stops. */
const restingBass: readonly TestEvent[] = [
  {
    at: 0,
    notes: [
      { name: "C5", length: 0.25 },
      { name: "C3", length: 0.25, hand: "LeftHand" },
    ],
  },
  { at: 0.25, notes: [{ name: "E5", length: 0.25 }] },
  { at: 0.5, notes: [{ name: "G4", length: 0.25 }] },
];

const bassMidiAt = (events: readonly TestEvent[], eventIndex: number) => {
  const observations = observe(stepsOf(events));
  const id = observations.bassByEvent[eventIndex];
  return id === undefined ? undefined : observations.notes[id]?.midi;
};

const topMidiAt = (events: readonly TestEvent[], eventIndex: number) => {
  const observations = observe(stepsOf(events));
  const id = observations.topByEvent[eventIndex];
  return id === undefined ? undefined : observations.notes[id]?.midi;
};

describe("observe, for the bass", () => {
  it("takes the lowest note sounding", () => {
    expect(bassMidiAt(restingBass, 0)).toBe(48);
  });

  it("keeps a bass note while its line rests", () => {
    expect(bassMidiAt(restingBass, 2)).toBe(48);
  });

  it("gives way to the next note in the bass line", () => {
    const moving: readonly TestEvent[] = [
      ...restingBass,
      { at: 0.75, notes: [{ name: "G3", length: 0.25, hand: "LeftHand" }] },
    ];
    expect(bassMidiAt(moving, 3)).toBe(55);
  });

  it("gives way to a lower note in another line", () => {
    const lower: readonly TestEvent[] = [
      ...restingBass,
      { at: 0.75, notes: [{ name: "A2", length: 0.25 }] },
    ];
    expect(bassMidiAt(lower, 3)).toBe(45);
  });

  it("lets a resting bass go a measure after it was struck", () => {
    const later: readonly TestEvent[] = [
      ...restingBass,
      { at: 1, notes: [{ name: "E5", length: 0.25 }] },
    ];
    expect(bassMidiAt(later, 3)).toBe(76);
  });
});

describe("observe, for the top voice", () => {
  it("keeps a melody note while its line rests over the accompaniment", () => {
    const restingMelody: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "G4", length: 0.25 },
          { name: "G3", length: 0.125, hand: "LeftHand" },
        ],
      },
      { at: 0.25, notes: [{ name: "E3", length: 0.125, hand: "LeftHand" }] },
    ];
    expect(topMidiAt(restingMelody, 1)).toBe(67);
  });
});
