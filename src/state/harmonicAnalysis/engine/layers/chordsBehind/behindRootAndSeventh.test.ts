import { describe, expect, it } from "vitest";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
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

/** I in C major, then the given two notes for a beat, then D and F over them for a beat, then I. */
const withTwoNotes = ([bass, upper]: readonly [
  string,
  string,
]): readonly TestEvent[] => [
  {
    at: 0,
    notes: [
      left("C3", 0.5),
      ...["E4", "G4", "C5"].map((name) => right(name, 0.5)),
    ],
  },
  { at: 0.5, notes: [left(bass, 0.5), right(upper, 0.25)] },
  { at: 0.75, notes: [right("D5", 0.125)] },
  { at: 0.875, notes: [right("F5", 0.125)] },
  {
    at: 1,
    notes: [
      left("C3", 0.5),
      ...["E4", "G4", "C5"].map((name) => right(name, 0.5)),
    ],
  },
];

const offeredBehind = (events: readonly TestEvent[]) =>
  [...(snapshotsOf(events).at(-1)?.hypotheses.values() ?? [])].flatMap(
    (each) =>
      each.kind === "Chord" &&
      isLive(each) &&
      each.behind?.rule === "rootAndSeventh"
        ? [[each.label, each.start]]
        : [],
  );

const opened = (events: readonly TestEvent[]) =>
  [...(snapshotsOf(events).at(-1)?.hypotheses.values() ?? [])].flatMap(
    (each) =>
      each.kind === "Chord" && isLive(each) && each.behind === undefined
        ? [[each.label, each.start]]
        : [],
  );

describe("the dominant seventh chord offered from its root and seventh", () => {
  it("is opened as a chord of its own where its seventh sounds below its root", () => {
    expect(opened(withTwoNotes(["F3", "G4"]))).toContainEqual(["G7/F", 1]);
  });

  it("is not offered from its root and third", () => {
    expect(offeredBehind(withTwoNotes(["B3", "G4"]))).toEqual([]);
  });

  it("is not offered behind a chord on its own root", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          left("C3", 0.5),
          ...["E4", "G4", "C5"].map((name) => right(name, 0.5)),
        ],
      },
      {
        at: 0.5,
        notes: [
          left("G2", 0.5),
          ...["B3", "D4", "G4"].map((name) => right(name, 0.25)),
        ],
      },
      { at: 0.75, notes: [right("F4", 0.25)] },
      {
        at: 1,
        notes: [
          left("C3", 0.5),
          ...["E4", "G4", "C5"].map((name) => right(name, 0.5)),
        ],
      },
    ];
    expect(offeredBehind(events)).toEqual([]);
  });
});
