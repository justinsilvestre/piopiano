import { describe, expect, it, vi } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import type { ExpectationRuns as Runs } from "#state/harmonicAnalysis/engine/expectations/expectationRuns.ts";
import type { ExpectationsKept as Kept } from "#state/harmonicAnalysis/engine/expectations/expectationsKept.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import type { Step } from "#state/score/step.ts";

const caching = vi.hoisted(() => ({ isOn: true }));

vi.mock(
  "#state/harmonicAnalysis/engine/expectations/expectationsKept.ts",
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import("#state/harmonicAnalysis/engine/expectations/expectationsKept.ts")
      >();
    class ExpectationsKept extends original.ExpectationsKept {
      override of(
        ...[heard, sources, isHeardInFull, raise]: Parameters<Kept["of"]>
      ) {
        return caching.isOn
          ? super.of(heard, sources, isHeardInFull, raise)
          : raise();
      }
    }
    return { ...original, ExpectationsKept };
  },
);

vi.mock(
  "#state/harmonicAnalysis/engine/expectations/expectationRuns.ts",
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import("#state/harmonicAnalysis/engine/expectations/expectationRuns.ts")
      >();
    class ExpectationRuns extends original.ExpectationRuns {
      override of(...[heard, name, notes, raise]: Parameters<Runs["of"]>) {
        return caching.isOn
          ? super.of(heard, name, notes, raise)
          : notes.flatMap(raise);
      }
    }
    return { ...original, ExpectationRuns };
  },
);

/** The answers to every expectation after each event of the passage, by expectation, with the caches of expectations on or off. */
function answersOf(passage: readonly Step[], isCaching: boolean) {
  caching.isOn = isCaching;
  const answers = analyse(observe(passage)).map((snapshot) =>
    [...snapshot.expectations.values()]
      .map((each) => [each.id, each.answers] as const)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
  caching.isOn = true;
  return answers;
}

const BASSES = ["C3", "C3", "G2", "F2", "G2", "C3", "F2", "G2", "C3"];

/** A seventh in measure 3 whose voice is silent until measure 9, over a chord a measure, so that its reach passes first. */
const lateAnswer = stepsOf(
  BASSES.map((bass, index) => ({
    at: index,
    notes: [
      ...(index === 2 ? [{ name: "F4", length: 1 }] : []),
      ...(index === 8 ? [{ name: "E4", length: 1 }] : []),
      { name: "C5", length: 1 },
      { name: bass, length: 1, hand: "LeftHand" as const },
    ],
  })),
);

/** The figure of a half measure of Bach's C-major prelude: a held bass, then a held note and a figure of three notes played twice in sixteenths. */
function halfMeasure(
  at: number,
  [low, middle, ...figure]: readonly string[],
): readonly TestEvent[] {
  return [
    {
      at,
      notes: [{ name: low ?? "C4", length: 0.5, hand: "LeftHand" as const }],
    },
    { at: at + 1 / 16, notes: [{ name: middle ?? "E4", length: 7 / 16 }] },
    ...[...figure, ...figure].map((name, index) => ({
      at: at + (index + 2) / 16,
      notes: [{ name, length: 1 / 16 }],
    })),
  ];
}

/** The first eleven measures of Bach's C-major prelude, from the Well-Tempered Clavier, Book 1, in broken chords. */
const prelude = stepsOf(
  [
    ["C4", "E4", "G4", "C5", "E5"],
    ["C4", "D4", "A4", "D5", "F5"],
    ["B3", "D4", "G4", "D5", "F5"],
    ["C4", "E4", "G4", "C5", "E5"],
    ["C4", "E4", "A4", "E5", "A5"],
    ["C4", "D4", "F#4", "A4", "D5"],
    ["B3", "D4", "G4", "D5", "G5"],
    ["B3", "C4", "E4", "G4", "C5"],
    ["A3", "C4", "E4", "G4", "C5"],
    ["D3", "A3", "D4", "F#4", "C5"],
    ["G3", "B3", "D4", "G4", "B4"],
  ].flatMap((notes, index) => [
    ...halfMeasure(index, notes),
    ...halfMeasure(index + 0.5, notes),
  ]),
);

describe("the engine's expectations", () => {
  it("are answered the same with the caches of expectations as without, in Clementi's Sonatina", () => {
    expect(answersOf(steps, true)).toEqual(answersOf(steps, false));
  }, 30_000);

  it("are answered the same with the caches of expectations as without, in broken chords", () => {
    expect(answersOf(prelude, true)).toEqual(answersOf(prelude, false));
  }, 60_000);

  it("are answered the same with the caches of expectations as without, where a seventh's answer comes after its reach", () => {
    expect(answersOf(lateAnswer, true)).toEqual(answersOf(lateAnswer, false));
  });
});
