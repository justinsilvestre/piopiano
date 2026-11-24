import { describe, expect, it } from "vitest";
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  Hypothesis,
  Reason,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  cadenceLabels,
  cadencesLabelledByPhrases,
} from "#state/harmonicAnalysis/engine/layers/cadences/cadenceStanding.ts";
import {
  cadencedGroup,
  closingSection,
  phrase,
  standingOnTheDominant,
} from "#state/harmonicAnalysis/patterns/cadence.ts";

const LABELS: ReadonlySet<string> = new Set(Object.values(cadenceLabels));

/** A live authentic cadence from event 4 with the given reasons, and a phrase ending with it, of the given status. */
function hypothesesWith(
  reasons: readonly Reason[],
  phraseStatus: Status,
): ReadonlyMap<string, Hypothesis> {
  return new Map<string, Hypothesis>([
    [
      "cadence",
      {
        ...chordForTest("cadence", [4, undefined]),
        kind: "Cadence",
        cadence: "Authentic",
        status: "Open",
        reasons,
        goalStart: 6,
        goalEnd: undefined,
      } as unknown as Hypothesis,
    ],
    [
      "phrase",
      {
        ...chordForTest("phrase", [0, undefined], ["cadence"]),
        kind: "Phrase",
        pattern: phrase,
        status: phraseStatus,
        cadenceIds: ["cadence"],
        goal: 6,
      } as unknown as Hypothesis,
    ],
  ]);
}

const unlabelled: readonly Reason[] = [];

const labelledBy = (via: string): readonly Reason[] => [
  {
    condition: cadenceLabels.ended,
    isMet: true,
    isFinding: true,
    noteIds: [],
    via,
  },
];

function labelOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): Reason | undefined {
  return cadencesLabelledByPhrases(hypotheses)[0]?.reasons.find((each) =>
    LABELS.has(each.condition),
  );
}

describe("cadencesLabelledByPhrases", () => {
  describe("for a cadence that a likely phrase ends with", () => {
    it("names that phrase", () => {
      expect(labelOf(hypothesesWith(unlabelled, "Open"))?.via).toBe("phrase");
    });

    it("gives the label as a finding", () => {
      expect(labelOf(hypothesesWith(unlabelled, "Open"))?.isFinding).toBe(true);
    });
  });

  describe("for a cadence that no likely phrase ends with any more", () => {
    const hypotheses = hypothesesWith(labelledBy("phrase"), "Unlikely");

    it("keeps the cadence live", () => {
      expect(cadencesLabelledByPhrases(hypotheses)[0]?.status).toBe("Open");
    });

    it("says that no likely phrase ends with it", () => {
      expect(labelOf(hypotheses)?.condition).toBe(cadenceLabels.unended);
    });

    it("names no phrase", () => {
      expect(labelOf(hypotheses)?.via).toBeUndefined();
    });
  });

  describe("for a cadence already labelled with the likely phrase that ends with it", () => {
    it("changes nothing", () => {
      expect(
        cadencesLabelledByPhrases(hypothesesWith(labelledBy("phrase"), "Open")),
      ).toEqual([]);
    });
  });

  describe("for a cadence labelled with a phrase that no longer ends with it, where another likely one does", () => {
    it("names the other", () => {
      expect(labelOf(hypothesesWith(labelledBy("gone"), "Open"))?.via).toBe(
        "phrase",
      );
    });
  });

  describe("for a cadence that a likely phrase ends with and a likelier cadenced group closes", () => {
    const hypotheses = new Map<string, Hypothesis>([
      ...hypothesesWith(unlabelled, "Open"),
      [
        "group",
        {
          ...chordForTest("group", [0, undefined], ["cadence", "phrase"]),
          kind: "CadencedGroup",
          pattern: cadencedGroup,
          status: "Open",
          cadenceIds: ["cadence"],
          goal: 6,
        } as unknown as Hypothesis,
      ],
    ]);
    const rankings: readonly Ranking[] = [
      {
        best: [],
        alternatives: [{ id: "phrase", shortfall: 1, detour: [] }],
        margin: 2,
      } as unknown as Ranking,
      { best: [{ id: "group", from: 0, to: 8 }], alternatives: [], margin: 2 },
    ];
    const label = () =>
      cadencesLabelledByPhrases(hypotheses, rankings)[0]?.reasons.find((each) =>
        LABELS.has(each.condition),
      );

    it("names the group", () => {
      expect(label()?.via).toBe("group");
    });

    it("says that it closes a likely group of phrases", () => {
      expect(label()?.condition).toBe(cadenceLabels.closesGroup);
    });
  });

  describe("for a cadence that a likelier closing section ends with", () => {
    const hypotheses = new Map<string, Hypothesis>([
      ...hypothesesWith(unlabelled, "Open"),
      [
        "closing",
        {
          ...chordForTest("closing", [2, undefined], ["cadence"]),
          kind: "CadencedGroup",
          pattern: closingSection,
          status: "Open",
          cadenceIds: ["cadence"],
          goal: 6,
        } as unknown as Hypothesis,
      ],
    ]);
    const rankings: readonly Ranking[] = [
      {
        best: [],
        alternatives: [{ id: "phrase", shortfall: 1, detour: [] }],
        margin: 2,
      } as unknown as Ranking,
      {
        best: [{ id: "closing", from: 2, to: 8 }],
        alternatives: [],
        margin: 2,
      },
    ];
    const label = () =>
      cadencesLabelledByPhrases(hypotheses, rankings)[0]?.reasons.find((each) =>
        LABELS.has(each.condition),
      );

    it("says that it ends a codetta after the cadence that closed the group before", () => {
      expect(label()?.condition).toBe(cadenceLabels.endsCodetta);
    });
  });

  describe("for a cadence that a likelier standing on the dominant ends with", () => {
    const hypotheses = new Map<string, Hypothesis>([
      ...hypothesesWith(unlabelled, "Open"),
      [
        "standing",
        {
          ...chordForTest("standing", [2, undefined], ["cadence"]),
          kind: "CadencedGroup",
          pattern: standingOnTheDominant,
          status: "Open",
          cadenceIds: ["cadence"],
          goal: 6,
        } as unknown as Hypothesis,
      ],
    ]);
    const rankings: readonly Ranking[] = [
      {
        best: [],
        alternatives: [{ id: "phrase", shortfall: 1, detour: [] }],
        margin: 2,
      } as unknown as Ranking,
      {
        best: [{ id: "standing", from: 2, to: 8 }],
        alternatives: [],
        margin: 2,
      },
    ];
    const label = () =>
      cadencesLabelledByPhrases(hypotheses, rankings)[0]?.reasons.find((each) =>
        LABELS.has(each.condition),
      );

    it("says that it restates the dominant of the half cadence that closed the group before", () => {
      expect(label()?.condition).toBe(cadenceLabels.endsStanding);
    });
  });
});
