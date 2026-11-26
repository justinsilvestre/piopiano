import { describe, expect, it } from "vitest";
import {
  chords,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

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

    it("hears the tonic held, named by its numeral in its key", () => {
      expect(labelsOf(events, "HeldChord")).toEqual(["C: I held"]);
    });

    it("holds it from the tonic up to the dominant", () => {
      expect(heldIn(events).map((each) => [each.start, each.end])).toEqual([
        [0, 4],
      ]);
    });

    it("gives way to the pre-dominant and dominant at its end", () => {
      expect(heldIn(events).map((each) => each.givesWay)).toEqual([true]);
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

  describe("over a pre-dominant leading on to the dominant", () => {
    const events = chords(
      ["C3", "Eb4", "G4", "C5"],
      ["Bb2", "D4", "G4", "D5"],
      ["Ab2", "Eb4", "Ab4", "C5"],
      ["Ab2", "Eb4", "F#4", "C5"],
      ["G2", "D4", "G4", "B4"],
    );

    it("offers the tonic held behind the chords it spans, at half their likelihood", () => {
      const last = snapshotsOf(events).at(-1);
      expect(
        heldIn(events).map((each) => last?.likelihoods.get(each.id)),
      ).toEqual([0.5]);
    });
  });

  it("does not give way where the tonic returns after the pre-dominant", () => {
    const events = chords(
      ["C3", "E4", "G4", "C5"],
      ["D3", "F4", "A4", "D5"],
      ["E3", "G4", "C5", "E5"],
      ["F3", "G4", "B4", "D5"],
      ["G2", "G4", "B4", "D5"],
    );
    expect(heldIn(events).map((each) => each.givesWay)).toEqual([false]);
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

  it("holds the tonic where its bass rises by step within it to the next chord", () => {
    const left = (name: string, at: number) => ({
      at,
      notes: [{ name, length: 0.25, hand: "LeftHand" as const }],
    });
    const events = [
      {
        at: 0,
        notes: [
          { name: "C3", length: 0.25, hand: "LeftHand" as const },
          ...["E4", "G4", "C5"].map((name) => ({ name, length: 0.75 })),
        ],
      },
      left("D3", 0.25),
      left("E3", 0.5),
      ...chords(["F3", "A4", "C5", "F5"], ["G3", "B4", "D5", "G5"]).map(
        (each) => ({ ...each, at: each.at + 0.75 }),
      ),
    ];
    expect(heldIn(events).map((each) => [each.start, each.end])).toEqual([
      [0, 4],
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

  describe("for a harmony other than the tonic", () => {
    it("hears the dominant held across a passing IV⁶ between V and V⁶", () => {
      const events = chords(
        ["C3", "E4", "G4", "C5"],
        ["G2", "D4", "G4", "B4"],
        ["A2", "C4", "F4", "A4"],
        ["B2", "D4", "G4", "G4"],
        ["C3", "C4", "E4", "G4"],
      );
      expect(labelsOf(events, "HeldChord")).toEqual(["C: V held"]);
    });

    it("holds it from its first hearing to its return", () => {
      const events = chords(
        ["C3", "E4", "G4", "C5"],
        ["G2", "D4", "G4", "B4"],
        ["A2", "C4", "F4", "A4"],
        ["B2", "D4", "G4", "G4"],
        ["C3", "C4", "E4", "G4"],
      );
      expect(heldIn(events).map((each) => [each.start, each.end])).toEqual([
        [1, 3],
      ]);
    });

    it("hears the dominant held across a six-four over its held bass", () => {
      const events = chords(
        ["C3", "E4", "G4", "C5"],
        ["G2", "D4", "G4", "B4"],
        ["G2", "E4", "G4", "C5"],
        ["G2", "D4", "G4", "B4"],
        ["C3", "C4", "E4", "G4"],
      );
      expect(labelsOf(events, "HeldChord")).toEqual(["C: V held"]);
    });

    it("hears no harmony held where the bass between its hearings passes through a member of it", () => {
      const events = chords(
        ["C3", "E4", "G4", "C5"],
        ["F3", "A4", "C5", "F5"],
        ["G3", "B4", "D5", "G5"],
        ["A3", "C5", "E5", "A5"],
        ["G3", "B4", "D5", "G5"],
        ["F3", "A4", "C5", "F5"],
        ["E3", "G4", "C5", "G5"],
        ["F3", "A4", "C5", "F5"],
        ["G3", "B4", "D5", "G5"],
        ["C3", "E4", "G4", "C5"],
      );
      expect(
        labelsOf(events, "HeldChord").filter((each) =>
          each.startsWith("C: IV"),
        ),
      ).toEqual([]);
    });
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
