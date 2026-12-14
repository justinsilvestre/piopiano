import { range } from "#core/basics.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import type { Piece as PieceRecord } from "#state/library/piece.ts";
import type { Section } from "#state/library/section.ts";
import {
  type Bar,
  bar,
  measuresOf,
  stepsOf,
  withFifths,
} from "#state/measureFixtures.ts";
import type { AppRequest, Model } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import type { Division } from "#state/page/pieceDivision.ts";
import * as PieceDivision from "#state/page/pieceDivision.ts";
import { sessionWith } from "#state/page/scalesExerciseFixtures.ts";
import type { Suggested } from "#state/page/sectionSuggestions.ts";
import type { Session } from "#state/session.ts";

const piece: PieceRecord = {
  id: "piece",
  title: "Piece",
  composer: "",
  arranger: "",
  genre: undefined,
  period: undefined,
  fileName: "",
  musicXml: "<score-partwise/>",
  chosenKey: undefined,
  filledByAssistant: [],
  addedAt: 0,
  lastOpenedAt: 0,
  edition: undefined,
};

function section(name: string, startMeasure: number, endMeasure: number) {
  return {
    id: name,
    pieceId: piece.id,
    name,
    startMeasure,
    endMeasure,
    chosenKey: undefined,
    createdAt: 0,
    updatedAt: 0,
  } satisfies Section;
}

function suggested(
  label: string,
  startMeasure: number,
  endMeasure: number,
): Suggested {
  return {
    position: startMeasure - 1,
    startMeasure,
    endMeasure,
    label,
    name: `${label} in C major`,
    reasons: [`Reason for ${label}`],
  };
}

/** Measures 1–8 divided as suggested into A (1–4) and B (5–8). */
const suggestedDivision: Division = PieceDivision.start(
  [1, 8],
  [suggested("A", 1, 4), suggested("B", 5, 8)],
);

function partNames(division: Division, sections: readonly Section[] = []) {
  return PieceDivision.parts(division, sections).map((part) => part.name);
}

describe("PieceDivision.start", () => {
  it("marks where each suggested section after the first begins", () => {
    expect(suggestedDivision.divisions).toEqual([5]);
  });

  it("marks nothing without suggestions", () => {
    expect(PieceDivision.start([1, 8], []).divisions).toEqual([]);
  });
});

describe("PieceDivision.parts", () => {
  it("names a part with a suggestion's measures after the suggestion", () => {
    expect(partNames(suggestedDivision)).toEqual([
      "A in C major",
      "B in C major",
    ]);
  });

  it("names a part after its measures once a mark inside a suggestion is added", () => {
    expect(
      partNames({ ...suggestedDivision, divisions: [5, 7] }).slice(1),
    ).toEqual(["Measures 5–6", "Measures 7–8"]);
  });

  it("names a part after its measures once the mark between two suggestions is removed", () => {
    expect(partNames({ ...suggestedDivision, divisions: [] })).toEqual([
      "Measures 1–8",
    ]);
  });

  it("names the parts of a plain division after their measures", () => {
    expect(
      partNames({ ...PieceDivision.start([1, 8], []), divisions: [3] }),
    ).toEqual(["Measures 1–2", "Measures 3–8"]);
  });

  it("does not count a part with the same measures as one of the user's sections as new", () => {
    expect(
      PieceDivision.parts(suggestedDivision, [section("Opening", 1, 4)]).map(
        (part) => part.isNew,
      ),
    ).toEqual([false, true]);
  });

  it("does not compare the parts with the section being divided", () => {
    expect(
      PieceDivision.parts(suggestedDivision, [section("Whole", 1, 8)]).map(
        (part) => part.match,
      ),
    ).toEqual([undefined, undefined]);
  });
});

describe("PieceDivision.notes", () => {
  it("gives a suggested part's reasons", () => {
    const [first] = PieceDivision.parts(suggestedDivision, []);
    expect(first && PieceDivision.notes(first)).toEqual(["Reason for A"]);
  });

  it("says when no new section is made for a part", () => {
    const [first] = PieceDivision.parts(suggestedDivision, [
      section("Opening", 1, 4),
    ]);
    expect(first && PieceDivision.notes(first)).toEqual([
      "Reason for A",
      "Same as your section “Opening”, so no new section",
    ]);
  });
});

/** Eight measures, the last four after a change of key signature, so that the app suggests a section at measure 5. */
const keyChangeBars: readonly Bar[] = range(0, 7).map((position) => {
  const each = bar([
    [0, [60 + position]],
    [1, [72 + 2 * position]],
  ]);
  return position < 4 ? each : withFifths(1, each);
});

function loaded(bars: readonly Bar[]): Model {
  return modelAfter(sessionWith(undefined), [
    actions.pieceScoreLoaded({
      steps: stepsOf(bars),
      measures: measuresOf(bars),
      firstMeasure: 1,
      lastMeasure: bars.length,
    }),
  ]);
}

function modelAfter(
  session: Session,
  actionsToSend: readonly AppAction[],
  model: Model = Piece.init(piece),
): Model {
  return actionsToSend.reduce(
    (current, action) => Piece.update(session, action, current)[0],
    model,
  );
}

function createdNames(
  session: Session,
  actionsToSend: readonly AppAction[],
): readonly string[] {
  const before = modelAfter(session, actionsToSend, loaded(keyChangeBars));
  const requests: readonly AppRequest[] = Piece.update(
    session,
    actions.pieceDivisionFinished(),
    before,
  )[2];
  return requests.flatMap((request) =>
    request.kind === "CreateSections"
      ? request.sections.map((each) => each.name)
      : [],
  );
}

describe("Piece.update", () => {
  const session = sessionWith(undefined);

  describe("when suggestions are asked for", () => {
    const suggesting = () =>
      modelAfter(
        session,
        [actions.pieceSuggestPressed()],
        loaded(keyChangeBars),
      );

    it("divides the whole piece", () => {
      expect(Piece.shownRange(session, suggesting())).toEqual([1, 8]);
    });

    it("marks where the suggested sections begin", () => {
      const { rangePick } = suggesting();
      expect(rangePick.kind === "Dividing" && rangePick.divisions).toEqual([5]);
    });

    it("closes the section menu", () => {
      expect(
        modelAfter(
          session,
          [
            actions.pieceMenuToggled("SectionMenu"),
            actions.pieceSuggestPressed(),
          ],
          loaded(keyChangeBars),
        ).openMenu,
      ).toBe("NoMenu");
    });

    it("starts nothing when Start is pressed", () => {
      expect(
        modelAfter(session, [actions.pieceStartPressed()], suggesting())
          .activity.kind,
      ).toBe("Idle");
    });

    it("leaves the range undivided once cancelled", () => {
      expect(
        modelAfter(session, [actions.pieceRangePickCancelled()], suggesting())
          .rangePick.kind,
      ).toBe("NotPicking");
    });
  });

  describe("when suggestions are asked for during a run", () => {
    it("stops the run", () => {
      expect(
        modelAfter(
          session,
          [
            actions.pieceModeChosen("Learn"),
            actions.pieceStartPressed(),
            actions.pieceSuggestPressed(),
          ],
          loaded(keyChangeBars),
        ).activity.kind,
      ).toBe("Idle");
    });
  });

  describe("when the app finds nothing to divide the piece by", () => {
    const plain = range(0, 1).map((position) => bar([[0, [60 + position]]]));

    it("says so", () => {
      expect(
        modelAfter(session, [actions.pieceSuggestPressed()], loaded(plain))
          .noSuggestionsFound,
      ).toBe(true);
    });

    it("does not divide the piece", () => {
      expect(
        modelAfter(session, [actions.pieceSuggestPressed()], loaded(plain))
          .rangePick.kind,
      ).toBe("NotPicking");
    });
  });

  describe("when a suggested division is finished", () => {
    it("creates a section named after each suggestion", () => {
      expect(createdNames(session, [actions.pieceSuggestPressed()])).toEqual([
        expect.stringMatching(/^A\b/),
        expect.stringMatching(/^B\b/),
      ]);
    });

    it("names a part whose boundary the user changed after its measures", () => {
      expect(
        createdNames(session, [
          actions.pieceSuggestPressed(),
          actions.pieceMeasureTapped(7, undefined),
        ]),
      ).toEqual([
        expect.stringMatching(/^A\b/),
        "Measures 5–6",
        "Measures 7–8",
      ]);
    });

    it("leaves out a part with the same measures as one of the user's sections", () => {
      const withSection: Session = {
        ...session,
        data: { ...session.data, sections: [section("Opening", 1, 4)] },
      };
      expect(
        createdNames(withSection, [actions.pieceSuggestPressed()]),
      ).toEqual([expect.stringMatching(/^B\b/)]);
    });
  });
});
