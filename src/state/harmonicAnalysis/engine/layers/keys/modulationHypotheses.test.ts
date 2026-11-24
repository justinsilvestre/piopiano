import { describe, expect, it } from "vitest";
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import {
  chords,
  chordsToMeasureFour,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  Hypothesis,
  KeyHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { derivedModulations } from "#state/harmonicAnalysis/engine/layers/keys/modulationHypotheses.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

/** The pattern of each modulation the engine has not ruled out once the passage is heard, as "label: pattern id". */
function modulationsIn(events: readonly TestEvent[]): readonly string[] {
  const snapshot = snapshotsOf(events).at(-1);
  return [...(snapshot?.hypotheses.values() ?? [])].flatMap((each) =>
    each.kind === "Modulation" && each.status !== "Closed"
      ? [`${each.label}: ${each.pattern.id}`]
      : [],
  );
}

const I = ["C3", "E4", "G4", "C5"];
const IV = ["F3", "F4", "A4", "C5"];
const V = ["G2", "D4", "G4", "B4"];
const vi = ["A2", "E4", "A4", "C5"];
const D = ["D3", "D4", "F#4", "A4"];
const Em = ["E3", "E4", "G4", "B4"];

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
    const events = chords(
      ...[I, IV, V, I, I, IV, V, I],
      ...[vi, D, V, D, V, I, D, V, Em, D, V],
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

const G_MAJOR = { tonic: { letter: "G", alter: 0 }, mode: "Major" } as const;

/** C major over events 0 to 4 and G major from event 4, as the best path of keys takes them. */
const home = keyForTest("key:0:C", [0, undefined]);
const away: KeyHypothesis = {
  ...keyForTest("key:4:G", [4, undefined]),
  key: G_MAJOR,
};
const keys: Ranking = {
  best: [
    { id: home.id, from: 0, to: 4 },
    { id: away.id, from: 4, to: 8 },
  ],
  alternatives: [],
  margin: 8,
};

/** The chords of the best path of chords: C over events 0 to 2, the given chord over 2 to 4, and G from 4. */
function hypothesesWith(
  before: ReturnType<typeof chord>,
): ReadonlyMap<string, Hypothesis> {
  return new Map<string, Hypothesis>([
    [home.id, home],
    [away.id, away],
    ["chord:0:C", chordForTest("chord:0:C", [0, 2])],
    ["chord:2", { ...chordForTest("chord:2", [2, 4]), chord: before }],
    ["chord:4:G", { ...chordForTest("chord:4:G", [4, 8]), chord: chord("G") }],
  ]);
}

const chordPath = [
  { id: "chord:0:C", from: 0, to: 2 },
  { id: "chord:2", from: 2, to: 4 },
  { id: "chord:4:G", from: 4, to: 8 },
];

describe("derivedModulations", () => {
  const withPivot = derivedModulations(
    hypothesesWith(chord("A", "Minor")),
    keys,
    chordPath,
    0,
  );

  it("gives one change of key for each change on the best path of keys", () => {
    expect(withPivot.map((each) => each.label)).toEqual(["C major → G major"]);
  });

  it("puts the change where the best path takes the new key", () => {
    expect(withPivot[0]?.point).toBe(4);
  });

  it("begins the change at a chord diatonic in both keys that ends where the new key begins", () => {
    expect(withPivot[0]?.start).toBe(2);
  });

  it("rests on both keys, the pivot chord, and the chord at the change", () => {
    expect(withPivot[0]?.restsOn).toEqual([
      "key:0:C",
      "key:4:G",
      "chord:2",
      "chord:4:G",
    ]);
  });

  it("takes no pivot chord where the chord before the change lies outside the old key", () => {
    expect(
      derivedModulations(hypothesesWith(chord("D")), keys, chordPath, 0)[0]
        ?.start,
    ).toBe(4);
  });

  it("closes a change of key the best path no longer takes", () => {
    const earlier = withPivot[0];
    const hypotheses = new Map(hypothesesWith(chord("A", "Minor")));
    if (earlier !== undefined) hypotheses.set(earlier.id, earlier);
    const stays = { ...keys, best: [{ id: home.id, from: 0, to: 8 }] };
    expect(
      derivedModulations(hypotheses, stays, chordPath, 0).map(
        (each) => each.status,
      ),
    ).toEqual(["Closed"]);
  });

  it("works out no change of key before the given event", () => {
    expect(
      derivedModulations(
        hypothesesWith(chord("A", "Minor")),
        keys,
        chordPath,
        5,
      ),
    ).toEqual([]);
  });
});
