import { range } from "#core/basics.ts";
import { utc } from "#core/time.ts";
import { actions } from "#state/app/appAction.ts";
import { note, step } from "#state/fixtures.ts";
import type { Piece as PieceRecord } from "#state/library/piece.ts";
import type { Section } from "#state/library/section.ts";
import * as Midi from "#state/midi.ts";
import type { Model } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import type { CursorPlace, Target } from "#state/page/pieceSectionOffer.ts";
import * as PieceSectionOffer from "#state/page/pieceSectionOffer.ts";
import type { Suggested } from "#state/page/sectionSuggestions.ts";
import type { Session } from "#state/session.ts";
import * as Settings from "#state/settings.ts";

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

function section(
  id: string,
  startMeasure: number,
  endMeasure: number,
): Section {
  return {
    id,
    pieceId: piece.id,
    name: id,
    startMeasure,
    endMeasure,
    chosenKey: undefined,
    createdAt: 0,
    updatedAt: 0,
  };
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
    reasons: [],
  };
}

/** Measures 1–4 as "Opening", 5–8 as "Middle", and 5–6 as "Phrase". */
const sections: readonly Section[] = [
  section("Opening", 1, 4),
  section("Middle", 5, 8),
  section("Phrase", 5, 6),
];

const session: Session = {
  data: {
    pieces: [piece],
    builtInChoices: [],
    sections: [...sections],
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

/** Eight measures of four quarter notes, with "Opening" selected. */
function loaded(): Model {
  const steps = range(0, 31).map((index) =>
    step(index, index * 0.25, [note("RightHand", 60 + (index % 12))]),
  );
  const [model] = Piece.update(
    session,
    actions.pieceScoreLoaded({
      steps,
      measures: [],
      firstMeasure: 1,
      lastMeasure: 8,
    }),
    Piece.init(piece),
  );
  return Piece.update(
    session,
    actions.pieceSectionSelected("Opening"),
    model,
  )[0];
}

function withSuggestions(value: readonly Suggested[], model: Model): Model {
  return { ...model, suggestions: { kind: "Listed", value } };
}

function tapped(measure: number, model: Model): Model {
  return Piece.update(
    session,
    actions.pieceMeasureTapped(measure, undefined),
    model,
  )[0];
}

function optionNames(measure: number, model: Model): string[] {
  return PieceSectionOffer.options(session, measure, model).map(
    (option) => option.name,
  );
}

function chosen(target: Target, place: CursorPlace, model: Model): Model {
  return Piece.update(
    session,
    actions.pieceOfferedSectionChosen(target, place),
    model,
  )[0];
}

/** The measure the cursor is in. */
function cursorMeasure(model: Model): number | undefined {
  return model.score.kind === "Loaded"
    ? model.score.steps[model.cursor]?.measureNumber
    : undefined;
}

describe("PieceSectionOffer.options", () => {
  it("lists the user's sections that include the measure, shortest first, then the whole piece", () => {
    expect(optionNames(6, loaded())).toEqual([
      "Phrase",
      "Middle",
      "Whole piece",
    ]);
  });

  it("leaves out the selected section", () => {
    expect(optionNames(2, loaded())).toEqual(["Whole piece"]);
  });

  it("lists at most three of the user's sections", () => {
    const many = [1, 2, 3, 4].map((size) => section(`S${size}`, 6, 6 + size));
    expect(
      PieceSectionOffer.options(
        { ...session, data: { ...session.data, sections: many } },
        7,
        loaded(),
      ).map((option) => option.name),
    ).toEqual(["S1", "S2", "S3", "Whole piece"]);
  });

  describe("when suggestions are listed", () => {
    it("lists each suggestion that includes the measure after the user's sections", () => {
      expect(
        optionNames(
          6,
          withSuggestions(
            [suggested("A", 1, 4), suggested("B", 5, 7), suggested("A′", 8, 8)],
            loaded(),
          ),
        ),
      ).toEqual(["Phrase", "Middle", "B in C major", "Whole piece"]);
    });

    it("leaves out a suggestion with the same measures as one of the user's sections", () => {
      expect(
        optionNames(6, withSuggestions([suggested("B", 5, 8)], loaded())),
      ).toEqual(["Phrase", "Middle", "Whole piece"]);
    });

    it("leaves out a suggestion with the same measures as the temporary range", () => {
      expect(
        optionNames(6, {
          ...withSuggestions([suggested("B", 5, 7)], loaded()),
          temporaryRange: [5, 7],
        }),
      ).toEqual(["Phrase", "Middle", "Whole piece"]);
    });

    it("lists suggestions even when the user has three sections that include the measure", () => {
      const many = [1, 2, 3].map((size) => section(`S${size}`, 6, 6 + size));
      expect(
        PieceSectionOffer.options(
          { ...session, data: { ...session.data, sections: many } },
          7,
          withSuggestions([suggested("B", 5, 8)], loaded()),
        ).map((option) => option.name),
      ).toEqual(["S1", "S2", "S3", "B in C major", "Whole piece"]);
    });
  });
});

describe("PieceSectionOffer.startsBefore", () => {
  it("tells that a section beginning before the tapped measure starts before it", () => {
    const [middle] = PieceSectionOffer.options(session, 7, loaded()).filter(
      (option) => option.name === "Middle",
    );
    expect(middle && PieceSectionOffer.startsBefore(7, middle)).toBe(true);
  });

  it("tells that a section beginning at the tapped measure does not start before it", () => {
    const [middle] = PieceSectionOffer.options(session, 5, loaded()).filter(
      (option) => option.name === "Middle",
    );
    expect(middle && PieceSectionOffer.startsBefore(5, middle)).toBe(false);
  });
});

describe("Piece.update choosing an offered section", () => {
  const middle: Target = { kind: "Saved", sectionId: "Middle" };

  it("selects the chosen section", () => {
    expect(
      chosen(middle, "AtTappedMeasure", tapped(7, loaded())).selectedSectionId,
    ).toBe("Middle");
  });

  it("closes the offer", () => {
    expect(
      chosen(middle, "AtTappedMeasure", tapped(7, loaded())).sectionOffer,
    ).toBeUndefined();
  });

  it("moves the cursor to the tapped measure", () => {
    expect(
      cursorMeasure(chosen(middle, "AtTappedMeasure", tapped(7, loaded()))),
    ).toBe(7);
  });

  it("moves the cursor to the section's start when chosen from its start", () => {
    expect(
      cursorMeasure(chosen(middle, "AtSectionStart", tapped(7, loaded()))),
    ).toBe(5);
  });

  it("selects the whole piece", () => {
    expect(
      chosen({ kind: "WholePiece" }, "AtSectionStart", tapped(7, loaded()))
        .selectedSectionId,
    ).toBeUndefined();
  });

  it("moves the cursor to the start of the whole piece when chosen from its start", () => {
    expect(
      cursorMeasure(
        chosen({ kind: "WholePiece" }, "AtSectionStart", tapped(7, loaded())),
      ),
    ).toBe(1);
  });

  describe("when the chosen section is a suggestion", () => {
    const suggestion: Target = {
      kind: "Suggested",
      suggested: suggested("B", 5, 7),
    };

    function suggestionChosen(place: CursorPlace): Model {
      return chosen(
        suggestion,
        place,
        tapped(6, withSuggestions([suggested("B", 5, 7)], loaded())),
      );
    }

    it("selects its measures as the temporary range", () => {
      expect(suggestionChosen("AtTappedMeasure").temporaryRange).toEqual([
        5, 7,
      ]);
    });

    it("deselects the saved section", () => {
      expect(
        suggestionChosen("AtTappedMeasure").selectedSectionId,
      ).toBeUndefined();
    });

    it("closes the offer", () => {
      expect(suggestionChosen("AtTappedMeasure").sectionOffer).toBeUndefined();
    });

    it("moves the cursor to the tapped measure", () => {
      expect(cursorMeasure(suggestionChosen("AtTappedMeasure"))).toBe(6);
    });

    it("moves the cursor to its start when chosen from its start", () => {
      expect(cursorMeasure(suggestionChosen("AtSectionStart"))).toBe(5);
    });
  });
});
