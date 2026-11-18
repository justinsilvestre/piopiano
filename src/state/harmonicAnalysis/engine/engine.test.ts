import { describe, expect, it } from "vitest";
import { noReaches } from "#state/harmonicAnalysis/engine/answerReach.ts";
import { BUILDERS, revised } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  changesAt,
  hypothesisAt,
  snapshotsOf,
  summaryOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  competitorsOf,
  type Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { unlikelyBassCondition } from "#state/harmonicAnalysis/engine/ranking.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** C D E F G in quarter notes over a C held in the bass. The D is note 2: the C above and the bass are notes 0 and 1. */
const scaleOverC: readonly TestEvent[] = ["C5", "D5", "E5", "F5", "G5"].map(
  (name, index) => ({
    at: index / 4,
    notes: [
      { name, length: 0.25 },
      ...(index === 0
        ? [{ name: "C3", length: 1.25, hand: "LeftHand" as const }]
        : []),
    ],
  }),
);

/** A phrase in C major that turns to G major at the F♯ of event 4 and closes there. */
const toTheDominant: readonly TestEvent[] = [
  ["C5", "E4", "C3"],
  ["D5", "F4", "B2"],
  ["E5", "G4", "C3"],
  ["C5", "A4", "F3"],
  ["D5", "A4", "F#3"],
  ["B4", "G4", "G3"],
  ["C5", "A4", "F#3"],
  ["B4", "G4", "G3"],
  ["D5", "B4", "G2"],
  ["A4", "F#4", "D3"],
  ["G4", "D4", "G2"],
].map((names, index) => ({
  at: index / 2,
  notes: names.map((name, voice) => ({
    name,
    length: index === 10 ? 1 : 0.5,
    hand: voice === 2 ? ("LeftHand" as const) : undefined,
  })),
}));

/** C and E over C, then a D that turns back to E♭ after the bass has left the chord. */
const wrongTurn: readonly TestEvent[] = [
  {
    at: 0,
    notes: [
      { name: "C5", length: 0.25 },
      { name: "C3", length: 0.75, hand: "LeftHand" },
    ],
  },
  { at: 0.25, notes: [{ name: "E5", length: 0.25 }] },
  { at: 0.5, notes: [{ name: "D5", length: 0.25 }] },
  { at: 0.75, notes: [{ name: "F#2", length: 0.25, hand: "LeftHand" }] },
  { at: 1, notes: [{ name: "Eb5", length: 0.25 }] },
];

// Each analysis takes a moment, so the tests share one run of each passage.
const scale = snapshotsOf(scaleOverC);
const phrase = snapshotsOf(toTheDominant);
const turn = snapshotsOf(wrongTurn);

describe("analyse", () => {
  describe("on a scale rising over a held C", () => {
    it("opens no chord from the C and the D alone", () => {
      expect(
        [...(scale[1]?.hypotheses.values() ?? [])].filter(
          (hypothesis) => hypothesis.kind === "Chord",
        ),
      ).toEqual([]);
    });

    it("opens a C-major chord reaching back to the start once the E is heard", () => {
      expect(hypothesisAt(scale, 2, "chord:0:C")?.start).toBe(0);
    });

    it("hears the D as a passing tone once the E is heard", () => {
      expect(hypothesisAt(scale, 2, "melody:2:Passing")?.fit).toBe(1);
    });

    it("rules out the D as a neighbor tone once the E is heard", () => {
      expect(hypothesisAt(scale, 2, "melody:2:Neighbor")?.status).toBe(
        "Closed",
      );
    });

    it("gives the C-major chord a full fit once the G is heard", () => {
      expect(changesAt(scale, 4, "chord:0:C")).toEqual(["FitRaised"]);
    });

    it("opens no chord beside the C-major chord at the F, a fourth above the bass with no third heard", () => {
      const hypotheses = scale[3]?.hypotheses ?? new Map();
      const cMajor = hypotheses.get("chord:0:C");
      expect(
        cMajor === undefined ? undefined : competitorsOf(hypotheses, cMajor),
      ).toEqual([]);
    });

    it("keeps the C-major chord open through the F", () => {
      expect(hypothesisAt(scale, 4, "chord:0:C")?.status).toBe("Open");
    });
  });

  describe("on a phrase that turns to G major", () => {
    it("hears the returning C-major chord as ending where the F-major chord begins", () => {
      expect(hypothesisAt(phrase, 3, "chord:2:C")?.end).toBe(3);
    });

    it("finds that C major fits worse at the F♯", () => {
      expect(changesAt(phrase, 4, "key:0:C")).toEqual(["FitLowered"]);
    });

    it("opens G major at the F♯", () => {
      expect(hypothesisAt(phrase, 4, "key:4:G")?.pattern.id).toBe("key-major");
    });

    it("hears a modulation from C major to G major once the cadence in G confirms it", () => {
      expect(hypothesisAt(phrase, 10, "modulation:key:0:C:G")?.fit).toBe(1);
    });

    it("ends C major where the modulation to G major happens", () => {
      expect(hypothesisAt(phrase, 10, "key:0:C")?.end).toBe(4);
    });

    it("hears the D-major chord at the F♯ as V of V in C major", () => {
      expect(hypothesisAt(phrase, 4, "numeral:chord:4:D:C")?.label).toBe(
        "C: V⁶/V",
      );
    });

    it("hears a perfect authentic cadence in G major at the end", () => {
      expect(
        hypothesisAt(phrase, 10, "cadence:numeral:chord:10:G:G:Authentic")
          ?.pattern.id,
      ).toBe("perfect-authentic-cadence");
    });

    it("finds that the cadence meets its whole definition once a likely phrase ends with it", () => {
      expect(
        hypothesisAt(phrase, 10, "cadence:numeral:chord:10:G:G:Authentic")?.fit,
      ).toBe(1);
    });
  });

  describe("on a decoration left the wrong way after its chord has ended", () => {
    it("moves the chord's end back to the decoration", () => {
      expect(changesAt(turn, 4, "chord:0:C")).toEqual(["Resegmented"]);
    });
  });

  it("does not read ahead: cutting the passage short leaves every earlier snapshot as it was", () => {
    const changed = phrase.flatMap((snapshot, cut) =>
      summaryOf(snapshotsOf(toTheDominant.slice(0, cut + 1)).at(-1)) ===
      summaryOf(snapshot)
        ? []
        : [cut],
    );
    expect(changed).toEqual([]);
  });
});

/**
 * The phrase's first event revised again after its C-major chord was found unlikely because the note it takes for its bass is unlikely,
 * and the chord as the second event leaves it.
 */
function chordAfterUnlikelyBass(): Hypothesis | undefined {
  const before = new Map(phrase[0]?.hypotheses);
  const chord = before.get("chord:0:C");
  if (chord === undefined) return undefined;
  before.set(chord.id, {
    ...chord,
    status: "Unlikely",
    reasons: [
      {
        condition: unlikelyBassCondition,
        isMet: false,
        isFinding: true,
        noteIds: [],
      },
    ],
  });
  const { hypotheses } = revised(
    heardUpTo(observe(stepsOf(toTheDominant)), 1),
    before,
    phrase[0]?.rankings.Key?.best.at(-1)?.id,
    {
      unseen: new Map(BUILDERS.map((name) => [name, new Map(before)])),
      bestKeyIds: new Set(),
      bestPhraseIds: new Set(),
      rankingStarts: {},
      keyRanking: undefined,
      reaches: noReaches(),
      voices: undefined,
    },
  );
  return hypotheses.get(chord.id);
}

describe("revised", () => {
  describe("with a chord still sounding that is unlikely because of its bass", () => {
    it("ends the chord where notes outside it are struck", () => {
      expect(chordAfterUnlikelyBass()?.end).toBe(1);
    });

    it("keeps the chord unlikely", () => {
      expect(chordAfterUnlikelyBass()?.status).toBe("Unlikely");
    });
  });
});
