import { describe, expect, it } from "vitest";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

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

  describe("when the bass's hand strikes a note joined to another line", () => {
    /** A D3 and B3 struck on the third beat, then a G3 on the downbeat that continues the B3's line, the nearer in pitch. */
    const leapToTonic = (at: number): readonly TestEvent[] => [
      {
        at: 0.5,
        notes: [
          { name: "F#4", length: 0.25 },
          { name: "B3", length: 0.25, hand: "LeftHand" },
          { name: "D3", length: 0.25, hand: "LeftHand" },
        ],
      },
      {
        at,
        notes: [
          { name: "G4", length: 0.25 },
          { name: "G3", length: 0.25, hand: "LeftHand" },
        ],
      },
    ];

    it("gives way to it on a beat as strong as its own", () => {
      expect(bassMidiAt(leapToTonic(1), 1)).toBe(55);
    });

    it("keeps the bass note through it on a weaker beat", () => {
      expect(bassMidiAt(leapToTonic(0.75), 1)).toBe(50);
    });
  });

  describe("when the bass's hand strikes a longer note on a weaker beat, joined to another line", () => {
    /** G3 and B3 for a beat on the downbeat, then an A3 for two beats on beat 2, continuing the B3's line, with the melody going on above. */
    const longerAbove: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "B4", length: 0.25 },
          { name: "B3", length: 0.25, hand: "LeftHand" },
          { name: "G3", length: 0.25, hand: "LeftHand" },
        ],
      },
      {
        at: 0.25,
        notes: [
          { name: "A4", length: 0.25 },
          { name: "A3", length: 0.5, hand: "LeftHand" },
        ],
      },
      { at: 0.5, notes: [{ name: "G4", length: 0.25 }] },
    ];

    it("keeps the bass note while the longer note has sounded for less than it did", () => {
      expect(bassMidiAt(longerAbove, 1)).toBe(55);
    });

    it("gives way to the longer note once it has sounded as long as the bass note did", () => {
      expect(bassMidiAt(longerAbove, 2)).toBe(57);
    });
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
