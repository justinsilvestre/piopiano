import { describe, expect, it } from "vitest";
import {
  hypothesisAt,
  snapshotsOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { struckAt } from "#state/harmonicAnalysis/engine/layers/chords/chordJudge.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  melody,
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** The C-major chord heard from the start, after the whole melody. */
const cChordAfter = (...names: readonly string[]) =>
  hypothesisAt(snapshotsOf(melody(...names)), names.length - 1, "chord:0:C");

describe("judgeEvent", () => {
  it("keeps a chord open through a passing tone that moves on by step to a member", () => {
    expect(cChordAfter("C5", "E5", "D5", "C5")?.status).toBe("Open");
  });

  it("keeps a chord open through a neighbor tone that returns to the member it left", () => {
    expect(cChordAfter("C5", "E5", "F5", "E5")?.status).toBe("Open");
  });

  it("keeps a chord open through two passing tones in a row that fill a fourth", () => {
    expect(cChordAfter("C5", "E5", "G5", "A5", "B5", "C6")?.status).toBe(
      "Open",
    );
  });

  // The A alone on the downbeat implies IV of its own, which the ranking may prefer, so only the span the judge gives the chord is checked.
  it("keeps a chord open through a chromatic passing tone and the two passing tones after it that fill a fourth", () => {
    const chord = cChordAfter("C5", "E5", "G5", "G#5", "A5", "B5", "C6");
    expect(chord !== undefined && chord.end === undefined).toBe(true);
  });

  it("ends a chord at a note outside it reached by leap", () => {
    expect(cChordAfter("C5", "E5", "A5")?.end).toBe(2);
  });

  it("ends a chord before a second passing tone that moves on to a third note outside it", () => {
    expect(cChordAfter("C5", "E5", "G5", "A5", "B5", "C#6")?.end).toBe(4);
  });

  it("ends a chord before a decoration once the next note turns back to a different note", () => {
    expect(cChordAfter("C5", "E5", "F5", "D#5")?.end).toBe(2);
  });

  it("keeps a chord open where two voices move together by step to notes outside it and on to its members", () => {
    const thirds = [
      ["C4", "E4"],
      ["D4", "F4"],
      ["E4", "G4"],
    ].map((names, index) => ({
      at: index / 4,
      notes: names.map((name) => ({ name, length: 1 / 4 })),
    }));
    expect(hypothesisAt(snapshotsOf(thirds), 2, "chord:0:C")?.status).toBe(
      "Open",
    );
  });

  it("raises its fit as more of its members are heard", () => {
    expect(cChordAfter("C5", "E5", "G5")?.fit).toBe(1);
  });
});

/**
 * ii⁶, then a six-four over G2 whose sixth and fourth, E5 and C5, move to the notes given over the same G2 within the beat,
 * then I. The six-four is the chord heard from event 1.
 */
function sixFourResolving(
  fifthAndThird: readonly string[],
  fourthLength = 0.125,
): readonly TestEvent[] {
  const right = (names: readonly string[], length: number) =>
    names.map((name) => ({ name, length }));
  return [
    {
      at: 0,
      notes: [
        { name: "F3", length: 0.25, hand: "LeftHand" as const },
        ...right(["F4", "A4", "D5"], 0.25),
      ],
    },
    {
      at: 0.25,
      notes: [
        { name: "G2", length: 0.25, hand: "LeftHand" as const },
        { name: "C5", length: fourthLength },
        { name: "E5", length: 0.125 },
      ],
    },
    { at: 0.375, notes: right(fifthAndThird, 0.125) },
    {
      at: 0.5,
      notes: [
        { name: "C3", length: 0.25, hand: "LeftHand" as const },
        ...right(["E4", "G4", "C5"], 0.25),
      ],
    },
  ];
}

const sixFourAfter = (events: readonly TestEvent[], eventIndex: number) =>
  hypothesisAt(snapshotsOf(events), eventIndex, "chord:1:C");

describe("judgeEvent on a six-four chord", () => {
  it("ends the six-four where its sixth and fourth fall by step to the fifth and third above its bass", () => {
    expect(sixFourAfter(sixFourResolving(["B4", "D5"]), 3)?.end).toBe(2);
  });

  it("ends the six-four where the fifth above its bass sounds and its sixth and fourth no longer do", () => {
    expect(sixFourAfter(sixFourResolving(["D5"]), 3)?.end).toBe(2);
  });

  it("keeps a triad over its fifth heard without its third open where the third above its bass follows", () => {
    const bare: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "F3", length: 0.25, hand: "LeftHand" as const },
          { name: "F4", length: 0.25 },
          { name: "A4", length: 0.25 },
          { name: "D5", length: 0.25 },
        ],
      },
      {
        at: 0.25,
        notes: [
          { name: "G2", length: 0.5, hand: "LeftHand" as const },
          { name: "C5", length: 0.125 },
        ],
      },
      { at: 0.375, notes: [{ name: "B4", length: 0.125 }] },
      { at: 0.5, notes: [{ name: "C5", length: 0.25 }] },
    ];
    expect(sixFourAfter(bare, 3)?.end).toBeUndefined();
  });

  it("keeps the six-four open through a note a step below its sixth while its fourth still sounds", () => {
    expect(
      sixFourAfter(sixFourResolving(["D5"], 0.25), 3)?.end,
    ).toBeUndefined();
  });

  it("keeps the six-four open where the notes below its sixth and fourth pass on down by step over its bass", () => {
    /** The sixth above the bass in the left hand and the fourth in the right, so that each hand's line is plain. */
    const sixths = (at: number, [left, right]: readonly string[]) => ({
      at,
      notes: [
        { name: left ?? "", length: 0.125, hand: "LeftHand" as const },
        { name: right ?? "", length: 0.125 },
      ],
    });
    const passing: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          { name: "F3", length: 0.25, hand: "LeftHand" as const },
          { name: "D5", length: 0.25 },
          { name: "F5", length: 0.25 },
        ],
      },
      {
        at: 0.25,
        notes: [
          { name: "G2", length: 0.5, hand: "LeftHand" as const },
          { name: "E4", length: 0.125, hand: "LeftHand" as const },
          { name: "C5", length: 0.125 },
        ],
      },
      sixths(0.375, ["D4", "B4"]),
      sixths(0.5, ["C4", "A4"]),
      sixths(0.625, ["B3", "G4"]),
    ];
    expect(sixFourAfter(passing, 3)?.end).toBeUndefined();
  });
});

describe("struckAt", () => {
  const passage = observe(stepsOf(melody("C5", "E5", "G5")));

  it("gives the notes struck at an event heard", () => {
    expect(struckAt(heardUpTo(passage, 1), 1).map((note) => note.id)).toEqual([
      1,
    ]);
  });

  it("gives nothing for an event not yet heard", () => {
    expect(struckAt(heardUpTo(passage, 1), 2)).toEqual([]);
  });
});
