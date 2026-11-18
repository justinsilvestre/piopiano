import { describe, expect, it } from "vitest";
import {
  chords,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { TestEvent } from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** C, D minor, C over E and F, each over a bass rising by step from C3, then the given chord. */
const risingFromTheTonicTo = (last: readonly string[]) =>
  chords(
    ["C3", "E4", "G4", "C5"],
    ["D3", "F4", "A4", "D5"],
    ["E3", "G4", "C5", "E5"],
    ["F3", "A4", "C5", "F5"],
    last,
  );

const heldIn = (events: ReturnType<typeof chords>) =>
  [...(snapshotsOf(events).at(-1)?.hypotheses.values() ?? [])].filter(
    (each): each is Extract<Hypothesis, { kind: "HeldChord" }> =>
      each.kind === "HeldChord" && each.status === "Ended",
  );

describe("held chords heard by the engine", () => {
  describe("over a bass rising by step from the tonic to the dominant in root position", () => {
    const events = risingFromTheTonicTo(["G3", "B4", "D5", "G5"]);

    it("hears the tonic held", () => {
      expect(labelsOf(events, "HeldChord")).toEqual(["C held"]);
    });

    it("holds it from the tonic up to the dominant", () => {
      expect(heldIn(events).map((each) => [each.start, each.end])).toEqual([
        [0, 4],
      ]);
    });

    it("keeps the chords on the surface on the best path", () => {
      expect(
        snapshotsOf(events)
          .at(-1)
          ?.rankings.Chord?.best.some((segment) =>
            segment.id.startsWith("held:"),
          ),
      ).toBe(false);
    });
  });

  it("hears a chord held between two hearings of it, a neighbor chord between them", () => {
    const events = chords(
      ["C3", "E4", "G4", "C5"],
      ["B2", "D4", "G4", "D5"],
      ["C3", "E4", "G4", "C5"],
    );
    expect(heldIn(events).map((each) => [each.start, each.end])).toEqual([
      [0, 2],
    ]);
  });

  it("hears no chord held where the bass leaps", () => {
    const events = chords(
      ["C3", "E4", "G4", "C5"],
      ["F3", "A4", "C5", "F5"],
      ["C3", "E4", "G4", "C5"],
    );
    expect(labelsOf(events, "HeldChord")).toEqual([]);
  });

  it("hears no tonic held from its six-four", () => {
    const events = chords(
      ["G2", "C4", "E4", "G4"],
      ["A2", "C4", "F4", "A4"],
      ["G2", "C4", "E4", "G4"],
    );
    expect(labelsOf(events, "HeldChord")).toEqual([]);
  });

  it("hears no chord held up to a dominant in first inversion", () => {
    const events = chords(["C3", "E4", "G4", "C5"], ["B2", "D4", "G4", "D5"]);
    expect(labelsOf(events, "HeldChord")).toEqual([]);
  });

  it("holds the tonic up to a dominant seventh whose bass falls to its root within the beat", () => {
    const events = [
      ...risingFromTheTonicTo(["F3", "G4", "B4", "D5"]).slice(0, 4),
      ...arpeggiated(2, ["F3", "G4", "B4", "D5"], "G2"),
    ];
    expect(heldIn(events).map((each) => [each.start, each.end])).toEqual([
      [0, 4],
    ]);
  });

  it("holds the tonic up to a cadential six-four", () => {
    const events = chords(
      ["E3", "G4", "C5", "E5"],
      ["F3", "A4", "D5", "F5"],
      ["G3", "C5", "E5", "G5"],
      ["G3", "B4", "D5", "G5"],
    );
    expect(heldIn(events).map((each) => [each.start, each.end])).toEqual([
      [0, 2],
    ]);
  });

  it("hears no tonic held where its bass falls to the fifth within the beat, as in alternating I⁶₄ and V⁷", () => {
    const events = [
      ...arpeggiated(0, ["C3", "E4", "G4", "C5"], "G2"),
      ...arpeggiated(0.5, ["D3", "F4", "B4", "D5"], "G2"),
      ...arpeggiated(1, ["C3", "E4", "G4", "C5"], "G2"),
    ];
    expect(labelsOf(events, "HeldChord")).toEqual([]);
  });

  it("holds the tonic over its pedal beneath a dominant seventh", () => {
    const events = [
      {
        at: 0,
        notes: [
          { name: "C3", length: 1.5, hand: "LeftHand" as const },
          { name: "E4", length: 0.5 },
          { name: "G4", length: 0.5 },
          { name: "C5", length: 0.5 },
        ],
      },
      {
        at: 0.5,
        notes: ["F4", "G4", "B4", "D5"].map((name) => ({ name, length: 0.5 })),
      },
      {
        at: 1,
        notes: ["E4", "G4", "C5"].map((name) => ({ name, length: 0.5 })),
      },
    ];
    expect(heldIn(events).map((each) => [each.start, each.end])).toEqual([
      [0, 2],
    ]);
  });

  describe("over a dominant pedal beneath a chord of the upper voices", () => {
    /** C and F, then G over a G2 held through the given chord above it and G again, then C. */
    const overPedal = (upper: readonly string[]) => [
      ...chords(["C3", "E4", "G4", "C5"], ["F3", "A4", "C5", "F5"]),
      {
        at: 1,
        notes: [
          { name: "G2", length: 1.5, hand: "LeftHand" as const },
          ...["B4", "D5", "G5"].map((name) => ({ name, length: 0.5 })),
        ],
      },
      {
        at: 1.5,
        notes: upper.map((name) => ({ name, length: 0.5 })),
      },
      {
        at: 2,
        notes: ["B4", "D5", "G5"].map((name) => ({ name, length: 0.5 })),
      },
      ...chords(["C3", "E4", "G4", "C5"]).map((each) => ({ ...each, at: 2.5 })),
    ];

    it("holds the dominant from where it begins up to its return", () => {
      expect(
        heldIn(overPedal(["F#4", "A4", "C5"])).map((each) => [
          each.start,
          each.end,
        ]),
      ).toEqual([[2, 4]]);
    });

    it("keeps the chord of the upper voices on the best path", () => {
      expect(
        snapshotsOf(overPedal(["F#4", "A4", "C5"]))
          .at(-1)
          ?.rankings.Chord?.best.some((segment) => segment.id.includes("F♯°")),
      ).toBe(true);
    });

    it("holds no dominant where the bass moves beneath the chord between", () => {
      const events = overPedal(["F#4", "A4", "C5"]).map((each) =>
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
      expect(heldIn(events).map((each) => each.label)).toEqual([]);
    });
  });

  it("hears no tonic held where a dominant seventh begins over it in the bass and its root sounds there a beat later", () => {
    const events = [
      {
        at: 0,
        notes: [
          { name: "C3", length: 0.75, hand: "LeftHand" as const },
          ...["E4", "G4", "C5"].map((name) => ({ name, length: 0.5 })),
        ],
      },
      {
        at: 0.5,
        notes: ["F4", "G4", "B4", "D5"].map((name) => ({ name, length: 0.5 })),
      },
      {
        at: 0.75,
        notes: [{ name: "G2", length: 0.25, hand: "LeftHand" as const }],
      },
      {
        at: 1,
        notes: [
          { name: "C3", length: 0.5, hand: "LeftHand" as const },
          ...["E4", "G4", "C5"].map((name) => ({ name, length: 0.5 })),
        ],
      },
    ];
    expect(labelsOf(events, "HeldChord")).toEqual([]);
  });
});

/** A chord in a half note from the given measure, its bass struck again an eighth later on the given lower note, within the beat. */
function arpeggiated(
  at: number,
  [bass = "C3", ...upper]: readonly string[],
  lower: string,
): readonly TestEvent[] {
  return [
    {
      at,
      notes: [
        { name: bass, length: 0.125, hand: "LeftHand" },
        ...upper.map((name) => ({ name, length: 0.5 })),
      ],
    },
    {
      at: at + 0.125,
      notes: [{ name: lower, length: 0.375, hand: "LeftHand" }],
    },
  ];
}
