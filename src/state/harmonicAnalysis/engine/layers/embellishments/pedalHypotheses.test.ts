import { describe, expect, it } from "vitest";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  type Hypothesis,
  isLive,
  type PedalHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** C and F, then G over a G2 held through the given chord above it and G again, then C. */
const overDominantPedal = (upper: readonly string[]): readonly TestEvent[] => [
  ...chords(["C3", "E4", "G4", "C5"], ["F3", "A4", "C5", "F5"]),
  {
    at: 1,
    notes: [
      { name: "G2", length: 1.5, hand: "LeftHand" as const },
      ...["B4", "D5", "G5"].map((name) => ({ name, length: 0.5 })),
    ],
  },
  { at: 1.5, notes: upper.map((name) => ({ name, length: 0.5 })) },
  {
    at: 2,
    notes: ["B4", "D5", "G5"].map((name) => ({ name, length: 0.5 })),
  },
  ...chords(["C3", "E4", "G4", "C5"]).map((each) => ({ ...each, at: 2.5 })),
];

/** C over a C2 held through G⁷ above it, then C again, and the C2 still sounding. */
const overTonicPedal: readonly TestEvent[] = [
  {
    at: 0,
    notes: [
      { name: "C2", length: 2, hand: "LeftHand" as const },
      ...["E4", "G4", "C5"].map((name) => ({ name, length: 0.5 })),
    ],
  },
  {
    at: 0.5,
    notes: ["F4", "G4", "B4", "D5"].map((name) => ({ name, length: 0.5 })),
  },
  { at: 1, notes: ["E4", "G4", "C5"].map((name) => ({ name, length: 0.5 })) },
];

const pedalsIn = (events: readonly TestEvent[], at = -1) =>
  [...(snapshotsOf(events).at(at)?.hypotheses.values() ?? [])].filter(
    (each): each is PedalHypothesis => each.kind === "Pedal" && isLive(each),
  );

const chordClaimsIn = (events: readonly TestEvent[]) =>
  [...(snapshotsOf(events).at(-1)?.hypotheses.values() ?? [])].flatMap(
    (each) => (each.kind === "Chord" && isLive(each) ? [each.claim] : []),
  );

const labelsOfKind = (events: readonly TestEvent[], kind: Hypothesis["kind"]) =>
  [...(snapshotsOf(events).at(-1)?.hypotheses.values() ?? [])].flatMap(
    (each) => (each.kind === kind && isLive(each) ? [each.label] : []),
  );

describe("pedal points heard by the engine", () => {
  describe("over a dominant held beneath a chord that leaves it out", () => {
    const events = overDominantPedal(["F#4", "A4", "C5"]);

    it("hears one pedal on G", () => {
      expect(pedalsIn(events).map((each) => each.pitchClass)).toEqual([7]);
    });

    it("spans it from the dominant it begins in to where the bass leaves it", () => {
      expect(pedalsIn(events).map((each) => [each.start, each.end])).toEqual([
        [2, 5],
      ]);
    });

    it("confirms it, since the dominant returns over it", () => {
      expect(pedalsIn(events).map((each) => each.status)).toEqual(["Ended"]);
    });

    it("holds no dominant as a harmony beneath the chords", () => {
      expect(labelsOfKind(events, "HeldChord")).toEqual([]);
    });
  });

  it("hears a pedal struck again beneath a six-four and a chord that leaves it out", () => {
    const upper = (at: number, names: readonly string[]) => ({
      at,
      notes: names.map((name) => ({ name, length: 0.5 })),
    });
    const events: readonly TestEvent[] = [
      ...chords(
        ["C2", "E4", "G4", "C5"],
        ["C2", "F4", "A4", "C5"],
        ["C2", "E4", "G4", "C5"],
      ),
      {
        at: 1.5,
        notes: [
          { name: "C2", length: 1.5, hand: "LeftHand" as const },
          ...["E4", "G4", "C5"].map((name) => ({ name, length: 0.5 })),
        ],
      },
      upper(2, ["F4", "G4", "B4", "D5"]),
      upper(2.5, ["E4", "G4", "C5"]),
      ...chords(["G2", "B4", "D5", "G5"]).map((each) => ({ ...each, at: 3 })),
    ];
    expect(pedalsIn(events).map((each) => [each.start, each.end])).toEqual([
      [0, 6],
    ]);
  });

  it("hears no pedal where the bass moves beneath the chord between", () => {
    const events = overDominantPedal(["F#4", "A4", "C5"]).map((each) =>
      each.at === 1.5
        ? {
            ...each,
            notes: [
              ...each.notes,
              { name: "F#2", length: 0.5, hand: "LeftHand" as const },
            ],
          }
        : each,
    );
    expect(pedalsIn(events)).toEqual([]);
  });

  it("hears no pedal beneath a lone six-four on the fourth above it, which is a pedal six-four", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "C2", length: 1.5, hand: "LeftHand" as const },
          ...["E4", "G4", "C5"].map((name) => ({ name, length: 0.5 })),
        ],
      },
      {
        at: 0.5,
        notes: ["F4", "A4", "C5"].map((name) => ({ name, length: 0.5 })),
      },
      {
        at: 1,
        notes: ["E4", "G4", "C5"].map((name) => ({ name, length: 0.5 })),
      },
    ];
    expect(pedalsIn(events)).toEqual([]);
  });

  it("hears no pedal beneath chords that are all on its root", () => {
    const events = overDominantPedal(["G4", "B4", "D5", "F5"]);
    expect(pedalsIn(events)).toEqual([]);
  });

  it("hears a pedal beneath changing chords that all hold it", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "C2", length: 2, hand: "LeftHand" as const },
          ...["E4", "G4", "C5"].map((name) => ({ name, length: 0.5 })),
        ],
      },
      ...[
        ["E4", "A4", "C5"],
        ["F4", "A4", "C5"],
        ["E4", "G4", "C5"],
      ].map((names, index) => ({
        at: (index + 1) / 2,
        notes: names.map((name) => ({ name, length: 0.5 })),
      })),
    ];
    expect(pedalsIn(events).map((each) => each.pitchClass)).toEqual([0]);
  });

  describe("over a tonic held beneath a dominant seventh and still sounding", () => {
    it("keeps the pedal open as the last event is heard", () => {
      expect(pedalsIn(overTonicPedal, -2).map((each) => each.status)).toEqual([
        "Open",
      ]);
    });

    it("ends the pedal where the music stops", () => {
      expect(pedalsIn(overTonicPedal).map((each) => each.status)).toEqual([
        "Ended",
      ]);
    });

    it("names the dominant seventh above the pedal", () => {
      expect(
        chordClaimsIn(overTonicPedal).some(
          (claim) =>
            claim.includes("seventh chord on G") &&
            claim.includes("above a pedal on C"),
        ),
      ).toBe(true);
    });

    it("does not name the returning tonic above the pedal", () => {
      expect(
        chordClaimsIn(overTonicPedal).filter((claim) =>
          claim.includes("above a pedal"),
        ),
      ).toHaveLength(1);
    });

    it("confirms it once the tonic returns over it", () => {
      expect(pedalsIn(overTonicPedal).map((each) => each.fit)).toEqual([1]);
    });
  });

  it("names the chords above the pedal without inversions", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "C2", length: 2, hand: "LeftHand" as const },
          ...["E4", "G4", "C5"].map((name) => ({ name, length: 0.5 })),
        ],
      },
      {
        at: 0.5,
        notes: ["F4", "A4", "C5"].map((name) => ({ name, length: 0.5 })),
      },
      {
        at: 1,
        notes: ["F4", "G4", "B4", "D5"].map((name) => ({
          name,
          length: 0.5,
        })),
      },
      {
        at: 1.5,
        notes: ["E4", "G4", "C5"].map((name) => ({ name, length: 0.5 })),
      },
    ];
    expect(labelsOfKind(events, "Numeral")).toContain("C: IV");
  });

  it("hears the chord above a pedal on through the pedal struck again", () => {
    const pedal = (length: number) => ({
      name: "C2",
      length,
      hand: "LeftHand" as const,
    });
    const upper = (names: readonly string[], length = 0.5) =>
      names.map((name) => ({ name, length }));
    const events: readonly TestEvent[] = [
      { at: 0, notes: [pedal(1), ...upper(["E4", "G4", "C5"])] },
      { at: 0.5, notes: upper(["F4", "G4", "B4", "D5"], 1) },
      { at: 1, notes: [pedal(0.5)] },
      { at: 1.5, notes: [pedal(0.5), ...upper(["E4", "G4", "C5"])] },
    ];
    const spans = [
      ...(snapshotsOf(events).at(-1)?.hypotheses.values() ?? []),
    ].flatMap((each) =>
      each.kind === "Chord" && isLive(each) && each.label === "G7"
        ? [[each.start, each.end]]
        : [],
    );
    expect(spans).toContainEqual([1, 3]);
  });

  it("opens a chord above a pedal where the pedal is struck again with it", () => {
    const pedal = (length: number) => ({
      name: "C2",
      length,
      hand: "LeftHand" as const,
    });
    const upper = (names: readonly string[]) =>
      names.map((name) => ({ name, length: 0.5 }));
    const events: readonly TestEvent[] = [
      { at: 0, notes: [pedal(1), ...upper(["E4", "G4", "C5"])] },
      { at: 0.5, notes: upper(["F4", "G4", "B4", "D5"]) },
      { at: 1, notes: [pedal(0.5), ...upper(["E4", "G4", "C5"])] },
      { at: 1.5, notes: [pedal(0.5), ...upper(["F4", "G4", "B4", "D5"])] },
      { at: 2, notes: [pedal(0.5), ...upper(["E4", "G4", "C5"])] },
    ];
    const starts = [
      ...(snapshotsOf(events).at(-1)?.hypotheses.values() ?? []),
    ].flatMap((each) =>
      each.kind === "Chord" && each.label === "G7" ? [each.start] : [],
    );
    expect(starts).toContain(3);
  });

  it("opens the chord above a pedal where its notes sound above it, not where a note outside it sounds above the pedal struck again", () => {
    const pedal = (length: number) => ({
      name: "C2",
      length,
      hand: "LeftHand" as const,
    });
    const upper = (names: readonly string[], length = 0.5) =>
      names.map((name) => ({ name, length }));
    const events: readonly TestEvent[] = [
      { at: 0, notes: [pedal(1), ...upper(["E4", "G4", "C5"])] },
      { at: 0.5, notes: upper(["F4", "G4", "B4", "D5"]) },
      { at: 1, notes: [pedal(0.5), ...upper(["E4", "G4", "C5"])] },
      { at: 1.5, notes: [pedal(0.5), ...upper(["C4", "F3", "D3"], 0.125)] },
      { at: 1.625, notes: upper(["B3", "G3", "F3", "D3"], 0.375) },
      { at: 2, notes: [pedal(0.5), ...upper(["E4", "G4", "C5"])] },
    ];
    const starts = [
      ...(snapshotsOf(events).at(-1)?.hypotheses.values() ?? []),
    ].flatMap((each) =>
      each.kind === "Chord" && each.label === "G7" ? [each.start] : [],
    );
    expect(starts).toContain(4);
  });

  describe("struck again beneath the first chord that leaves it out, before any pedal is heard", () => {
    const pedal = { name: "C2", length: 0.5, hand: "LeftHand" as const };
    const upper = (names: readonly string[]) =>
      names.map((name) => ({ name, length: 0.5 }));
    const startsOf = (events: readonly TestEvent[], label: string) =>
      [...(snapshotsOf(events).at(-1)?.hypotheses.values() ?? [])].flatMap(
        (each) =>
          each.kind === "Chord" && each.label === label ? [each.start] : [],
      );

    it("opens the chord above the tonic struck again", () => {
      const events: readonly TestEvent[] = [
        { at: 0, notes: [pedal, ...upper(["E4", "G4", "C5"])] },
        { at: 0.5, notes: [pedal, ...upper(["F4", "G4", "B4", "D5"])] },
        { at: 1, notes: [pedal, ...upper(["E4", "G4", "C5"])] },
      ];
      expect(startsOf(events, "G7")).toContain(1);
    });

    it("opens none above a bass struck again after a chord on another root", () => {
      const events: readonly TestEvent[] = [
        { at: 0, notes: [pedal, ...upper(["E4", "A4", "C5"])] },
        { at: 0.5, notes: [pedal, ...upper(["F4", "G4", "B4", "D5"])] },
        { at: 1, notes: [pedal, ...upper(["E4", "G4", "C5"])] },
      ];
      expect(startsOf(events, "G7")).not.toContain(1);
    });

    it("opens none above a bass struck again that is neither the tonic nor the dominant", () => {
      const d = { ...pedal, name: "D2" };
      const events: readonly TestEvent[] = [
        { at: 0, notes: [pedal, ...upper(["E4", "G4", "C5"])] },
        {
          at: 0.5,
          notes: [{ ...pedal, name: "G2" }, ...upper(["D4", "G4", "B4"])],
        },
        { at: 1, notes: [pedal, ...upper(["E4", "G4", "C5"])] },
        { at: 1.5, notes: [d, ...upper(["F4", "A4", "D5"])] },
        { at: 2, notes: [d, ...upper(["E4", "G4", "C5"])] },
        { at: 2.5, notes: [pedal, ...upper(["E4", "G4", "C5"])] },
      ];
      expect(startsOf(events, "C")).not.toContain(4);
    });

    it("opens the chord above the tonic triad of a key kept, though another key is likelier", () => {
      const e = { ...pedal, name: "E2" };
      const b = { ...pedal, name: "B1" };
      const a = { ...pedal, name: "A2" };
      const eMajor = upper(["G#4", "B4", "E5"]);
      const bSeventh = upper(["F#4", "A4", "D#5"]);
      const events: readonly TestEvent[] = [
        { at: 0, notes: [e, ...eMajor] },
        { at: 0.5, notes: [b, ...bSeventh] },
        { at: 1, notes: [e, ...eMajor] },
        { at: 1.5, notes: [b, ...bSeventh] },
        { at: 2, notes: [e, ...eMajor] },
        { at: 2.5, notes: [a, ...upper(["C4", "E4", "A4"])] },
        { at: 3, notes: [a, ...upper(["B3", "D4", "E4", "G#4"])] },
      ];
      expect(startsOf(events, "E7")).toContain(6);
    });
  });

  it("ends the chord above a pedal where the pedal is struck again beneath its own chord", () => {
    const pedal = (length: number) => ({
      name: "C2",
      length,
      hand: "LeftHand" as const,
    });
    const upper = (names: readonly string[]) =>
      names.map((name) => ({ name, length: 0.5 }));
    const events: readonly TestEvent[] = [
      { at: 0, notes: [pedal(1), ...upper(["E4", "G4", "C5"])] },
      { at: 0.5, notes: upper(["F4", "G4", "B4", "D5"]) },
      { at: 1, notes: [pedal(0.5), ...upper(["E4", "G4", "C5"])] },
      { at: 1.5, notes: [pedal(0.5), ...upper(["F4", "G4", "B4", "D5"])] },
      { at: 2, notes: [pedal(0.5), ...upper(["E4", "G4", "C5"])] },
    ];
    const ends = [
      ...(snapshotsOf(events).at(-1)?.hypotheses.values() ?? []),
    ].flatMap((each) =>
      each.kind === "Chord" &&
      isLive(each) &&
      each.label === "G7" &&
      each.start === 1
        ? [each.end]
        : [],
    );
    expect(ends).toEqual([2]);
  });
});
