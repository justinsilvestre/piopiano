import { range } from "#core/basics.ts";
import { utc } from "#core/time.ts";
import { note, step } from "#state/fixtures.ts";
import * as PieceFixtures from "#state/library/pieceFixtures.ts";
import * as Section from "#state/library/section.ts";
import * as Midi from "#state/midi.ts";
import type { LastRun, Model } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import * as PieceSummary from "#state/page/pieceSummary.ts";
import * as AttemptFixtures from "#state/progress/attemptFixtures.ts";
import type { Hands } from "#state/score/hand.ts";
import type { Session } from "#state/session.ts";
import * as Settings from "#state/settings.ts";

const piece = PieceFixtures.piece("Piece");

/** "Part A", measures 1–6, and "Part B", measures 7–12. */
const parts: readonly Section.Section[] = [
  { ...Section.wholePiece("piece", 1, 6), id: "A", name: "Part A" },
  { ...Section.wholePiece("piece", 7, 12), id: "B", name: "Part B" },
];

const session: Session = {
  data: {
    pieces: [piece],
    builtInChoices: [],
    sections: parts,
    attempts: [],
    exercises: [],
    exerciseAttempts: [],
    scaleAttempts: [],
    sightReading: undefined,
    scales: undefined,
    settings: Settings.default_,
  },
  midi: Midi.unavailable,
  now: 1000000,
  zone: utc,
  heldKeys: [],
  assistantPassword: undefined,
  assistant: new Map(),
  deviceAnalyses: new Map(),
  builtIns: [],
  collections: [],
  shippedAnalysed: new Set(),
  builtInGrades: new Map(),
  deviceGrades: new Map(),
  builtInIndex: { kind: "NotRead" },
};

const steps = range(0, 47).map((index) =>
  step(index, index * 0.25, [note("RightHand", 72), note("LeftHand", 48)]),
);

/** A run with the given hands and accuracy. */
function run(accuracy: number, hands: Hands = "Both"): LastRun {
  return {
    attempt: { ...AttemptFixtures.learn("piece", accuracy), hands },
    previousBest: undefined,
  };
}

/** The twelve-measure piece after a run over "Part A" with two wrong keys in each of measures 4 and 5. */
function afterPartA(): Model {
  return {
    ...Piece.init(piece),
    score: {
      kind: "Loaded",
      steps,
      measures: [],
      firstMeasure: 1,
      lastMeasure: 12,
    },
    selectedSectionId: "A",
    review: {
      hands: "Both",
      tempoPercent: 100,
      steps: steps.slice(0, 24),
      mistakes: [
        { step: 12, wrong: [73, 74], missed: [] },
        { step: 16, wrong: [73, 74], missed: [] },
      ],
    },
  };
}

/** The trouble spot of "Part A" being practiced, measures 3–5, found in the given section. */
function practicing(sectionId: string | undefined): Model {
  const found = afterPartA();
  return {
    ...found,
    selectedSectionId: undefined,
    temporaryRange: [3, 5],
    troubleSpot: {
      spot: { first: 4, last: 5 },
      range: { first: 3, last: 5 },
      sectionId,
      mode: "Perform",
      hands: "Both",
      tempoPercent: 100,
      review: found.review ?? {
        hands: "Both",
        tempoPercent: 100,
        steps: [],
        mistakes: [],
      },
      outer: undefined,
    },
  };
}

/** A smaller trouble spot, measures 4–5, being practiced within the trouble spot of "Part A". */
function practicingWithin(): Model {
  const outer = practicing("A");
  return {
    ...outer,
    temporaryRange: [4, 5],
    troubleSpot: outer.troubleSpot && {
      ...outer.troubleSpot,
      spot: { first: 5, last: 5 },
      range: { first: 4, last: 5 },
      outer: outer.troubleSpot,
    },
  };
}

function labels(model: Model, lastRun: LastRun): string[] {
  return PieceSummary.summaryActions(session, model, lastRun).map(
    PieceSummary.summaryActionLabel,
  );
}

describe("PieceSummary.summaryActions", () => {
  describe("after a run below Gold with a trouble spot", () => {
    it("offers the trouble spot first", () => {
      expect(labels(afterPartA(), run(0.8))).toEqual([
        "Practice measures 3–5 with the right hand",
        "Go again",
      ]);
    });
  });

  describe("after a run at Gold with a trouble spot", () => {
    it("offers the trouble spot beside the next section", () => {
      expect(labels(afterPartA(), run(0.96))).toEqual([
        "Next: Part B ›",
        "Practice measures 3–5 with the right hand",
        "Go again",
      ]);
    });
  });

  describe("after a run at Gold that started partway through its section", () => {
    it("offers to go again first, beside the next section", () => {
      const partway = run(0.96);
      expect(
        labels(
          { ...afterPartA(), review: undefined },
          { ...partway, attempt: { ...partway.attempt, partialFrom: 3 } },
        ),
      ).toEqual(["Go again", "Next: Part B ›"]);
    });
  });

  describe("after a run over a trouble spot below Gold", () => {
    it("offers to go again first", () => {
      expect(labels(practicing("A"), run(0.8, "LeftOnly"))).toEqual([
        "Go again",
      ]);
    });
  });

  describe("after a run over a trouble spot with one hand at Gold", () => {
    it("offers both hands first", () => {
      expect(labels(practicing("A"), run(0.96, "LeftOnly"))).toEqual([
        "Play with both hands",
        "Go again",
      ]);
    });
  });

  describe("after a run over a trouble spot with both hands at Gold", () => {
    it("offers to go back to the section first", () => {
      expect(labels(practicing("A"), run(0.96))).toEqual([
        "Back to Part A",
        "Go again",
      ]);
    });
  });

  describe("after a run over a smaller trouble spot with both hands at Gold", () => {
    it("offers to go back to the larger trouble spot first", () => {
      expect(labels(practicingWithin(), run(0.96))).toEqual([
        "Back to measures 3–5",
        "Go again",
      ]);
    });
  });

  describe("after a run at Gold back in a larger trouble spot that started partway through it", () => {
    it("offers to go again first, beside going on from it", () => {
      const partway = run(0.96);
      expect(
        labels(
          { ...practicing("A"), review: undefined },
          { ...partway, attempt: { ...partway.attempt, partialFrom: 4 } },
        ),
      ).toEqual(["Go again", "Back to Part A"]);
    });
  });

  describe("after a run over a trouble spot found in the whole piece", () => {
    it("offers to go back to the whole piece", () => {
      expect(labels(practicing(undefined), run(0.96))[0]).toBe(
        "Back to the whole piece",
      );
    });
  });
});

/** "Part A" divided into "A1", measures 1–3, and "A2", measures 4–6. */
const nested: Session = {
  ...session,
  data: {
    ...session.data,
    sections: [
      ...parts,
      { ...Section.wholePiece("piece", 1, 3), id: "A1", name: "A1" },
      { ...Section.wholePiece("piece", 4, 6), id: "A2", name: "A2" },
    ],
  },
};

describe("PieceSummary.summaryActions after a run at Gold back in the section from a trouble spot", () => {
  it("offers to go again first, beside the next section", () => {
    expect(
      labels({ ...afterPartA(), review: undefined, restartAt: 0 }, run(0.96)),
    ).toEqual(["Go again", "Next: Part B ›"]);
  });
});

describe("PieceSummary.troubleSpotLabel", () => {
  it("names the measures to practice", () => {
    expect(
      PieceSummary.troubleSpotLabel({ first: 11, last: 13 }, undefined),
    ).toBe("Practice measures 11–13");
  });

  it("names the one hand to practice them with", () => {
    expect(
      PieceSummary.troubleSpotLabel({ first: 11, last: 13 }, "RightHand"),
    ).toBe("Practice measures 11–13 with the right hand");
  });
});

describe("PieceSummary.troubleSpotShortLabel", () => {
  it("names the measures and the one hand briefly", () => {
    expect(
      PieceSummary.troubleSpotShortLabel({ first: 11, last: 13 }, "LeftHand"),
    ).toBe("Measures 11–13, left hand");
  });

  it("is the full offer when there is no hand to name", () => {
    expect(
      PieceSummary.troubleSpotShortLabel({ first: 11, last: 13 }, undefined),
    ).toBe("Practice measures 11–13");
  });
});

describe("PieceSummary.summaryActionLabel", () => {
  describe("after the last section within another reaches Gold", () => {
    it("offers to play all of the section it lies within", () => {
      const model = {
        ...afterPartA(),
        selectedSectionId: "A2",
        review: undefined,
      };
      expect(
        PieceSummary.summaryActions(nested, model, run(0.96)).map(
          PieceSummary.summaryActionLabel,
        )[0],
      ).toBe("Play all of Part A ›");
    });
  });
});

describe("PieceSummary.progress", () => {
  const score = { percent: 1, perfect: true };

  it("claims a new medal for a run that sets one", () => {
    expect(PieceSummary.progress(run(1), score)).toBe("New medal · Perfect");
  });

  it("names only the medal of a run over a range that is not a saved section", () => {
    const overRange = run(1);
    expect(
      PieceSummary.progress(
        { ...overRange, attempt: { ...overRange.attempt, sectionId: "" } },
        score,
      ),
    ).toBe("Perfect");
  });

  it("names only the medal of a run over part of its section", () => {
    const partway = run(1);
    expect(
      PieceSummary.progress(
        { ...partway, attempt: { ...partway.attempt, partialFrom: 3 } },
        score,
      ),
    ).toBe("Perfect");
  });
});

describe("PieceSummary.note", () => {
  it("says nothing after a run over a trouble spot", () => {
    expect(PieceSummary.note(practicing("A"))).toBeUndefined();
  });

  it("says that a run over part of a section sets no scores", () => {
    const partway = run(0.9);
    expect(
      PieceSummary.note({
        ...afterPartA(),
        lastRun: {
          ...partway,
          attempt: { ...partway.attempt, partialFrom: 3 },
        },
      }),
    ).toBe(
      "Recorded in this section's history. Only runs through the whole section count toward its scores.",
    );
  });
});

describe("PieceSummary.rangeName", () => {
  it("names the measure a run over part of its section began at", () => {
    const partway = run(0.9);
    expect(
      PieceSummary.rangeName(session, {
        ...afterPartA(),
        lastRun: {
          ...partway,
          attempt: { ...partway.attempt, partialFrom: 3 },
        },
      }),
    ).toBe("Part A, from measure 3");
  });
});

describe("PieceSummary.performBreakdown", () => {
  const twoSteps = [
    step(0, 0, [note("RightHand", 60)]),
    step(1, 0.25, [note("RightHand", 62)]),
  ];
  const mistakes = [
    { step: 0, wrong: [], missed: [60] },
    { step: 1, wrong: [60, 65], missed: [] },
  ];
  const summary = {
    notes: 0.5,
    timing: 1,
    flow: 1,
    wrongCount: 2,
    stepsPlayed: 2,
    hands: "RightOnly",
    perNote: [],
    mistakes,
  } as const;
  const performed = (tempoPercent: number): LastRun => ({
    attempt: { ...AttemptFixtures.perform("piece", 0.5), tempoPercent },
    previousBest: undefined,
  });

  it("leaves out of the wrong notes those that were missed notes played out of time", () => {
    expect(
      PieceSummary.performBreakdown(
        performed(100),
        { hands: "RightOnly", tempoPercent: 100, steps: twoSteps, mistakes },
        summary,
        1000,
      ),
    ).toContain("Wrong notes 1");
  });

  it("gives the tempo the run was played at", () => {
    expect(
      PieceSummary.performBreakdown(performed(55), undefined, summary, 1000),
    ).toContain("Tempo 55%");
  });
});
