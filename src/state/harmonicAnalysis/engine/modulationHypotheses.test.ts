import { describe, expect, it } from "vitest";
import {
  chords,
  chordsToMeasureFour,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import {
  hypothesisAt,
  snapshotsOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  Hypothesis,
  ModulationHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { derivedModulations } from "#state/harmonicAnalysis/engine/modulationHypotheses.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import type { TestEvent } from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { stepsOf } from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { modulation } from "#state/harmonicAnalysis/patterns/key.ts";

/** The pattern of each modulation the engine has not ruled out once the passage is heard, as "label: pattern id". */
function modulationsIn(events: readonly TestEvent[]): readonly string[] {
  const snapshot = snapshotsOf(events).at(-1);
  return [...(snapshot?.hypotheses.values() ?? [])].flatMap((each) =>
    each.kind === "Modulation" && each.status !== "Closed"
      ? [`${each.label}: ${each.pattern.id}`]
      : [],
  );
}

describe("modulations heard by the engine", () => {
  it("hears C major moving to A♭ major through the shared C as a common-tone modulation", () => {
    const events = chordsToMeasureFour(
      ["C3", "E4", "G4", "C5"],
      ["Ab2", "Eb4", "Ab4", "C5"],
      ["Eb3", "Db4", "G4", "Bb4"],
      ["Ab2", "Eb4", "Ab4", "C5"],
    );
    expect(modulationsIn(events)).toContain(
      "C major → A♭ major: common-tone-modulation",
    );
  });

  it("hears C major moving to G major through a chord of both keys as a pivot-chord modulation", () => {
    const events = chordsToMeasureFour(
      ["C3", "E4", "G4", "C5"],
      ["A2", "E4", "A4", "C5"],
      ["D3", "D4", "F#4", "A4"],
      ["G2", "D4", "G4", "B4"],
    );
    expect(modulationsIn(events)).toContain("C major → G major: modulation");
  });

  it("hears C minor moving to A minor through a respelled diminished seventh as an enharmonic modulation", () => {
    const events = chordsToMeasureFour(
      ["C3", "Eb4", "G4", "C5"],
      ["B2", "D4", "F4", "Ab4"],
      ["A2", "C4", "E4", "A4"],
      ["E3", "D4", "G#4", "B4"],
      ["A2", "C4", "E4", "A4"],
    );
    expect(modulationsIn(events)).toContain(
      "C minor → A minor: enharmonic-modulation",
    );
  });
});

describe("the key a confirmed change of key leaves", () => {
  const I = ["C3", "E4", "G4", "C5"];
  const IV = ["F3", "F4", "A4", "C5"];
  const V = ["G2", "D4", "G4", "B4"];
  const V7 = ["G2", "F4", "G4", "B4"];
  const vi = ["A2", "E4", "A4", "C5"];
  const D7 = ["D3", "C4", "F#4", "A4"];
  const I6 = ["E3", "E4", "G4", "C5"];
  /** A phrase that moves from C major to a cadence in G major, then one that returns to C major, whose F♮ first sounds at event 12. */
  const thereAndBack = chords(
    ...[I, IV, V, I, vi, D7, V, V, I6, D7, V, V, IV, V7, I, I],
  );

  it("stays offered, heard going on, while no later phrase has closed in the new key", () => {
    expect(hypothesisAt(snapshotsOf(thereAndBack), 10, "key:5:C")?.status).toBe(
      "Open",
    );
  });

  it("opens anew no sooner than a note of its scale outside the new key's sounds", () => {
    expect(snapshotsOf(thereAndBack).at(-1)?.hypotheses.has("key:10:C")).toBe(
      false,
    );
  });
});

describe("derivedModulations", () => {
  /** C major heard from event 5, where a change of key from C major to a G major a phrase has confirmed happens. */
  function keysAfterChangeAtStart(): readonly Hypothesis[] {
    const heard = heardUpTo(
      observe(stepsOf(chords(...Array(8).fill(["C3", "E4", "G4", "C5"])))),
      7,
    );
    const g = {
      ...keyForTest("key:2:G", [2, undefined]),
      key: { tonic: { letter: "G", alter: 0 }, mode: "Major" as const },
      confirmedBy: "phrase:0:5",
    };
    const change: ModulationHypothesis = {
      ...keyForTest("modulation:key:5:C:G", [4, 7], ["key:5:C", "key:2:G"]),
      kind: "Modulation",
      pattern: modulation,
      from: keyForTest("key:5:C", [5, undefined]).key,
      to: g.key,
      point: 5,
    };
    const hypotheses = new Map<string, Hypothesis>([
      ["key:2:G", g],
      ["key:5:C", keyForTest("key:5:C", [5, undefined])],
      [change.id, change],
    ]);
    return derivedModulations(heard, hypotheses, new Map());
  }

  it("does not end a key at a change of key happening where it begins", () => {
    expect(keysAfterChangeAtStart().map((each) => each.id)).not.toContain(
      "key:5:C",
    );
  });
});
