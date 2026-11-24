import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  Hypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { diatonicChord } from "#state/harmonicAnalysis/patterns/numeral.ts";
import { chordOfNumeral } from "../references/chord-of-numeral";
import type { PlacedLabel } from "../references/place-labels";
import { labelAgreementsOf, type Reading } from "./label-agreement";

const EVENT_ONSETS = [0, 0.25, 0.5, 0.75];

/** C major throughout, a C-major triad on events 0 and 1, and a G-major triad from event 2, with an E-minor triad live beside it. */
function reading(extra: readonly Hypothesis[] = []): Reading {
  const hypotheses: Hypothesis[] = [
    keyForTest("k", [0, undefined]),
    chordForTest("c", [0, 2]),
    { ...chordForTest("g", [2, undefined]), chord: chord("G") },
    { ...chordForTest("e", [2, undefined]), chord: chord("E", "Minor") },
    ...extra,
  ];
  return {
    hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
    rankings: {
      Key: { best: [{ id: "k", from: 0, to: 4 }], alternatives: [], margin: 1 },
      Chord: {
        best: [
          { id: "c", from: 0, to: 2 },
          { id: "g", from: 2, to: 4 },
        ],
        alternatives: [],
        margin: 1,
      },
    },
  };
}

function label(
  numeral: string,
  [onset, end]: readonly [number, number] = [0.5, 1],
  inKey: Key = key("C"),
): PlacedLabel {
  return {
    measure: 1,
    beat: 1,
    key: inKey,
    numeral,
    chord: chordOfNumeral(numeral, inKey),
    onset,
    end,
  };
}

const agreementOf = (placed: PlacedLabel, extra?: readonly Hypothesis[]) =>
  labelAgreementsOf([placed], reading(extra), EVENT_ONSETS)[0];

const numeralForTest: NumeralHypothesis = {
  ...keyForTest("n", [2, undefined]),
  kind: "Numeral",
  layer: "Function",
  pattern: diatonicChord,
  numeral: { kind: "Diatonic", degree: 5, text: "V" },
  key: key("C"),
  chordId: "g",
  bassMember: 0,
  harmonicFunction: undefined,
};

describe("labelAgreementsOf", () => {
  describe("for the event matched with a label", () => {
    it("takes the event at the label's onset", () => {
      expect(agreementOf(label("V"))?.event).toBe(2);
    });

    it("takes the first event after the onset", () => {
      expect(agreementOf(label("V", [0.6, 1]))?.event).toBe(3);
    });

    it("takes the event sounding at the onset where none begins before the label ends", () => {
      expect(agreementOf(label("V", [0.6, 0.7]))?.event).toBe(2);
    });
  });

  describe("for what is heard", () => {
    it("gives the Roman numeral the likeliest way of hearing takes", () => {
      expect(agreementOf(label("V"), [numeralForTest])?.heard.numeral).toBe(
        "V",
      );
    });
  });

  describe("over the label's time", () => {
    it("counts the time during which the chord agrees", () => {
      expect(agreementOf(label("V7"))?.overTime.chordTime).toBe(0.5);
    });
  });
});
