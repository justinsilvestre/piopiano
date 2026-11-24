import { describe, expect, it } from "vitest";
import type {
  CadenceHypothesis,
  Hypothesis,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  authenticCadence,
  halfCadence,
  perfectAuthenticCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { type MeasureSpan, placeLabels } from "../references/place-labels";
import { readRomanText } from "../references/read-roman-text";
import { referenceCadencesOf } from "../references/reference-cadences";
import { cadenceFiguresOf } from "./cadence-standing";

const C_MAJOR = { tonic: { letter: "C", alter: 0 }, mode: "Major" } as const;

/** Eight measures of four quarter-note events each. */
const SPANS = new Map<number, MeasureSpan>(
  Array.from({ length: 8 }, (_, index) => [
    index + 1,
    { start: index, length: 1 },
  ]),
);
const ONSETS = Array.from({ length: 32 }, (_, index) => index / 4);
const SCORE = {
  beatLengthAt: () => 0.25,
  spans: SPANS,
  isTonicOnTop: () => true,
};

/** A cadence whose goal arrives at the event, heard for a beat. */
function cadence(
  goal: number,
  kind: "Authentic" | "Half" = "Authentic",
  status: Status = "Ended",
): CadenceHypothesis {
  return {
    kind: "Cadence",
    id: `cadence:${goal}:${kind}`,
    layer: "Cadence",
    label: kind,
    claim: kind,
    pattern: kind === "Half" ? halfCadence : perfectAuthenticCadence,
    start: goal,
    end: goal + 1,
    status,
    fit: 1,
    restsOn: [],
    reasons: [],
    cadence: kind,
    key: C_MAJOR,
    goalStart: goal,
    goalEnd: goal + 1,
  };
}

const reading = (
  cadences: readonly CadenceHypothesis[],
  likely: readonly string[] = [],
) => ({
  hypotheses: new Map<string, Hypothesis>(
    cadences.map((each) => [each.id, each]),
  ),
  likelihoods: new Map(likely.map((id) => [id, 1])),
});

const reference = (text: string) =>
  referenceCadencesOf(
    [
      {
        name: "expert",
        labels: placeLabels(readRomanText(text), SPANS),
        labelled: undefined,
        phraseMarks: undefined,
      },
    ],
    SCORE,
  );

/** The figures, with the same snapshot at every event. */
const figures = (text: string, ...snapshot: Parameters<typeof reading>) =>
  cadenceFiguresOf(
    reference(text),
    ONSETS.map(() => reading(...snapshot)),
    { onsets: ONSETS, minutes: 1 },
    SCORE,
  );

const CADENCE = "m1 C: I\nm2 IV\nm3 V\nm4 I";
/** The event at which measure 4 begins. */
const M4 = 12;

describe("cadenceFiguresOf", () => {
  describe("at an expert's cadence", () => {
    it("says the engine prefers a most likely cadence of the same family", () => {
      expect(
        figures(CADENCE, [cadence(M4)], [cadence(M4).id]).references[0]
          ?.hindsight,
      ).toBe("Preferred");
    });

    it("says the engine names a live cadence of the same family", () => {
      expect(figures(CADENCE, [cadence(M4)]).references[0]?.hindsight).toBe(
        "Named",
      );
    });

    it("accepts a cadence within a beat of the arrival", () => {
      expect(figures(CADENCE, [cadence(M4 + 1)]).references[0]?.hindsight).toBe(
        "Named",
      );
    });

    it("does not accept a cadence two beats from the arrival", () => {
      expect(figures(CADENCE, [cadence(M4 + 2)]).references[0]?.hindsight).toBe(
        "NeverNamed",
      );
    });

    it("says the engine names only another kind", () => {
      expect(
        figures(CADENCE, [cadence(M4, "Half")]).references[0]?.hindsight,
      ).toBe("OtherKind");
    });

    it("says the engine set its cadence aside", () => {
      expect(
        figures(CADENCE, [cadence(M4, "Authentic", "Unlikely")]).references[0]
          ?.hindsight,
      ).toBe("SetAside");
    });

    it("looks at the time a measure after the arrival", () => {
      const snapshots = ONSETS.map((_, event) =>
        reading(event < 15 ? [cadence(M4)] : []),
      );
      expect(
        cadenceFiguresOf(
          reference(CADENCE),
          snapshots,
          { onsets: ONSETS, minutes: 1 },
          SCORE,
        ).references[0]?.atTheTime,
      ).toBe("NeverNamed");
    });

    it("gives where the cadence arrives in whole notes", () => {
      expect(figures(CADENCE, []).references[0]?.onset).toBe(3);
    });

    it("gives the lengths of its measure and of a beat there", () => {
      const [result] = figures(CADENCE, []).references;
      expect([result?.measureLength, result?.beat]).toEqual([1, 0.25]);
    });
  });

  describe("at an expert's cadence, by kind", () => {
    const imperfect = (goal: number) => ({
      ...cadence(goal),
      id: `imperfect:${goal}`,
      pattern: authenticCadence,
    });

    it("says the engine prefers a most likely cadence of the expert's kind", () => {
      expect(
        figures(CADENCE, [cadence(M4)], [cadence(M4).id]).references[0]
          ?.kindInHindsight,
      ).toBe("Preferred");
    });

    it("says the engine names only another kind where it names an IAC at a PAC", () => {
      expect(
        figures(CADENCE, [imperfect(M4)]).references[0]?.kindInHindsight,
      ).toBe("OtherKind");
    });

    it("says the engine names the expert's kind beside a likelier one of the family", () => {
      expect(
        figures(CADENCE, [cadence(M4), imperfect(M4)], [imperfect(M4).id])
          .references[0]?.kindAtTheTime,
      ).toBe("Named");
    });
  });

  describe("where its cadence is set aside in hindsight", () => {
    const setAside = (reasons: CadenceHypothesis["reasons"]) => ({
      ...cadence(M4, "Authentic", "Closed"),
      reasons,
    });
    const reason = (condition: string, more: object = {}) => ({
      condition,
      isMet: false,
      noteIds: [],
      ...more,
    });

    it("gives the conditions of its definition that are not met", () => {
      expect(
        figures(CADENCE, [setAside([reason("It ends a phrase.")])])
          .references[0]?.unmet,
      ).toEqual(["It ends a phrase."]);
    });

    it("leaves out conditions that may still be met", () => {
      expect(
        figures(CADENCE, [
          setAside([reason("It ends a phrase.", { isPending: true })]),
        ]).references[0]?.unmet,
      ).toEqual([]);
    });

    it("leaves out findings", () => {
      expect(
        figures(CADENCE, [
          setAside([reason("A rival is likelier.", { isFinding: true })]),
        ]).references[0]?.unmet,
      ).toEqual([]);
    });

    it("gives none while a cadence of the family is live", () => {
      expect(
        figures(CADENCE, [
          setAside([reason("It ends a phrase.")]),
          { ...cadence(M4), id: "live" },
        ]).references[0]?.unmet,
      ).toEqual([]);
    });
  });

  describe("where no expert gives a cadence", () => {
    it("finds a cadence named in hindsight", () => {
      expect(
        figures(CADENCE, [cadence(M4), cadence(4)]).falseInHindsight,
      ).toEqual([
        {
          where: "m2 b1",
          kinds: ["PAC"],
          mostLikely: [],
          onExpertChords: [],
          fineKinds: ["PAC"],
          mostLikelyFineKinds: [],
        },
      ]);
    });

    it("says which are on the experts' chords", () => {
      expect(
        figures("m1 C: I\nm2 V b2 I\nm3 IV\nm4 I", [cadence(5)])
          .falseInHindsight[0]?.onExpertChords,
      ).toEqual(["PAC"]);
    });

    it("finds a cadence shown at the time and dropped later", () => {
      const snapshots = ONSETS.map((_, event) =>
        reading(event < 8 ? [cadence(4)] : []),
      );
      expect(
        cadenceFiguresOf(
          reference(CADENCE),
          snapshots,
          { onsets: ONSETS, minutes: 1 },
          SCORE,
        ).falseAtTheTime.map((each) => each.where),
      ).toEqual(["m2 b1"]);
    });

    it("finds a cadence opened after its beat is over, within a measure", () => {
      const snapshots = ONSETS.map((_, event) =>
        reading(event >= 6 && event < 8 ? [cadence(4)] : []),
      );
      expect(
        cadenceFiguresOf(
          reference(CADENCE),
          snapshots,
          { onsets: ONSETS, minutes: 1 },
          SCORE,
        ).falseAtTheTime.map((each) => each.where),
      ).toEqual(["m2 b1"]);
    });

    it("leaves out a cadence opened more than a measure after it arrives", () => {
      const snapshots = ONSETS.map((_, event) =>
        reading(event >= 10 ? [cadence(4)] : []),
      );
      expect(
        cadenceFiguresOf(
          reference(CADENCE),
          snapshots,
          { onsets: ONSETS, minutes: 1 },
          SCORE,
        ).falseAtTheTime,
      ).toEqual([]);
    });

    it("says which are most likely", () => {
      expect(
        figures(CADENCE, [cadence(4)], [cadence(4).id]).falseInHindsight[0]
          ?.mostLikely,
      ).toEqual(["PAC"]);
    });
  });

  it("says how many of the experts' differing cadences the engine names", () => {
    const experts = [
      "m1 C: I\nm2 IV\nm3 V\nm4 I",
      "m1 C: I\nm2 IV\nm3 V\nm4 vi",
    ];
    const differing = referenceCadencesOf(
      experts.map((text, index) => ({
        name: `expert ${index}`,
        labels: placeLabels(readRomanText(text), SPANS),
        labelled: undefined,
        phraseMarks: undefined,
      })),
      SCORE,
    );
    expect(
      cadenceFiguresOf(
        differing,
        ONSETS.map(() => reading([cadence(M4)])),
        { onsets: ONSETS, minutes: 1 },
        SCORE,
      ).differences,
    ).toEqual([
      {
        where: "m4 b1",
        families: ["Authentic", "Deceptive"],
        atTheTime: 1,
        hindsight: 1,
      },
    ]);
  });

  describe("splitting the cadences no expert gives into finer kinds", () => {
    it("names a PAC before the expert's first cadence a PAC", () => {
      expect(
        figures(CADENCE, [cadence(4)]).falseInHindsight[0]?.fineKinds,
      ).toEqual(["PAC"]);
    });

    it("names a PAC after the expert's PAC in the same key a codetta", () => {
      expect(
        figures(CADENCE, [cadence(20)]).falseInHindsight[0]?.fineKinds,
      ).toEqual(["Codetta"]);
    });

    it("says which finer kinds are most likely", () => {
      expect(
        figures(CADENCE, [cadence(20)], [cadence(20).id]).falseInHindsight[0]
          ?.mostLikelyFineKinds,
      ).toEqual(["Codetta"]);
    });
  });

  it("names an imperfect authentic cadence by its pattern", () => {
    const imperfect = { ...cadence(4), pattern: authenticCadence };
    expect(figures(CADENCE, [imperfect]).falseInHindsight[0]?.kinds).toEqual([
      "IAC",
    ]);
  });
});
