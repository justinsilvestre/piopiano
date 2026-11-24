import { describe, expect, it } from "vitest";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { ProgressionHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** Chords in half notes, each written from the bass up, the bass in the left hand. */
function chords(
  ...voicings: readonly (readonly string[])[]
): readonly TestEvent[] {
  return voicings.map(([bass = "C3", ...upper], index) => ({
    at: index / 2,
    notes: [
      { name: bass, length: 0.5, hand: "LeftHand" as const },
      ...upper.map((name) => ({ name, length: 0.5 })),
    ],
  }));
}

const I = ["C3", "E4", "G4", "C5"];
const IV = ["F3", "F4", "A4", "C5"];
const V = ["G2", "D4", "G4", "B4"];
const I64 = ["G2", "C4", "E4", "G4"];

/** The progressions in C major as the last event is heard, before it is known that the music stops there, as "label: fit, status", the fit rounded to two places. */
function progressionsIn(events: readonly TestEvent[]): readonly string[] {
  const snapshot = snapshotsOf(events)[events.length - 1];
  return [...(snapshot?.hypotheses.values() ?? [])]
    .filter(
      (each): each is ProgressionHypothesis =>
        each.kind === "Progression" && each.label.endsWith("in C major"),
    )
    .map(
      (each) =>
        `${each.label}: ${Math.round(each.fit * 100) / 100}, ${each.status}`,
    );
}

/** Whether the tonic–subdominant–dominant–tonic progression in C major still waits for the rest of its functions as the last event is heard. */
function waitsForFunctions(events: readonly TestEvent[]): boolean | undefined {
  const progression = [
    ...(snapshotsOf(events)[events.length - 1]?.hypotheses.values() ?? []),
  ].find(
    (each) =>
      each.kind === "Progression" && each.label === "T–S–D–T in C major",
  );
  return progression?.reasons.some((each) => each.isPending === true);
}

describe("progressions heard by the engine", () => {
  it("waits for the functions of a progression not heard yet", () => {
    expect(waitsForFunctions(chords(I, IV))).toBe(true);
  });

  it("waits for nothing once the progression is complete", () => {
    expect(waitsForFunctions(chords(I, IV, V, I))).toBe(false);
  });

  it("hears I–IV–V–I as tonic–subdominant–dominant–tonic", () => {
    expect(progressionsIn(chords(I, IV, V, I))).toContain(
      "T–S–D–T in C major: 1, Open",
    );
  });

  it("hears I–IV–I as tonic–subdominant–tonic", () => {
    expect(progressionsIn(chords(I, IV, I))).toContain(
      "T–S–T in C major: 1, Open",
    );
  });

  it("keeps tonic–subdominant–dominant–tonic open halfway through", () => {
    expect(progressionsIn(chords(I, IV))).toContain(
      "T–S–D–T in C major: 0.5, Open",
    );
  });

  it("goes on through the dominant once V follows IV", () => {
    expect(progressionsIn(chords(I, IV, V))).toContain(
      "T–S–D–T in C major: 0.75, Open",
    );
  });

  it("counts a repeated function as one step", () => {
    expect(
      progressionsIn(chords(I, IV, ["D3", "F4", "A4", "D5"], V, I)),
    ).toContain("T–S–D–T in C major: 1, Open");
  });

  it("closes tonic–subdominant–dominant–tonic once the subdominant goes back to the tonic", () => {
    expect(progressionsIn(chords(I, IV, I))).toContain(
      "T–S–D–T in C major: 0.5, Closed",
    );
  });

  it("closes tonic–subdominant–tonic once the subdominant goes on to the dominant", () => {
    expect(progressionsIn(chords(I, IV, V))).toContain(
      "T–S–T in C major: 0.67, Closed",
    );
  });

  it("hears a cadential six-four and its V as one dominant step", () => {
    expect(progressionsIn(chords(I, IV, I64, V, I))).toContain(
      "T–S–D–T in C major: 1, Open",
    );
  });

  it("hears a cadential six-four as dominant before its V comes", () => {
    expect(progressionsIn(chords(I, IV, I64))).toContain(
      "T–S–D–T in C major: 0.75, Open",
    );
  });

  describe("when the music after its last chord is no longer heard in its key", () => {
    const FSharp = ["F#2", "C#4", "F#4", "A#4"];
    const B = ["B2", "D#4", "F#4", "B4"];
    const CSharp7 = ["C#3", "E#4", "G#4", "B4"];
    const leaving = chords(
      I,
      IV,
      FSharp,
      B,
      CSharp7,
      FSharp,
      B,
      CSharp7,
      FSharp,
    );

    it("closes the progression", () => {
      expect(progressionsIn(leaving)).toContain(
        "T–S–D–T in C major: 0.5, Closed",
      );
    });

    it("ends its span where its last chord ends", () => {
      const progression = [
        ...(snapshotsOf(leaving).at(-1)?.hypotheses.values() ?? []),
      ].find((each) => each.label === "T–S–D–T in C major");
      expect(progression?.end).toBe(2);
    });
  });

  it("closes tonic–dominant–tonic once an applied dominant follows its dominant", () => {
    const C7 = ["C3", "E4", "G4", "Bb4"];
    expect(progressionsIn(chords(I, V, C7, IV))).toContain(
      "T–D–T in C major: 0.67, Closed",
    );
  });
});
