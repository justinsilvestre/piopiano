import { describe, expect, it } from "vitest";
import { actions } from "#state/app/appAction.ts";
import {
  analysePassage,
  loadAnalysisPassage,
  readAnalysisScore,
  stopAnalysis,
} from "#state/effects/analysisPassageEffects.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import { note, step } from "#state/fixtures.ts";
import { clementiSonatina as analysis } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import { steps as clementiSteps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { piecePassageOf } from "#state/harmonicAnalysis/piecePassage.ts";
import { bar, measuresOf } from "#state/measureFixtures.ts";
import {
  analysisOf,
  init,
  left,
  type Model,
  openPassage,
  openPiece,
  SHORT_WINDOW,
  subscriptions,
  update as updateWith,
} from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import {
  noRowsKept,
  rowsKeptAt,
} from "#state/page/harmonicAnalysis/rowsKept.ts";
import type { SoundOutput } from "#state/settings.ts";

const output: SoundOutput = { kind: "BuiltInSynth" };
const update = (action: Parameters<typeof updateWith>[1], model: Model) =>
  updateWith(output, action, model);

/** The page once its score has loaded, with one note at each of the first two events. */
const loaded = update(
  actions.harmonicAnalysisScoreLoaded([
    step(0, 0, [note("RightHand", 72)]),
    step(1, 0.25, [note("RightHand", 76)]),
  ]),
  init,
)[0];

const lastEvent = analysis.events.length - 1;

describe("harmonicAnalysis update", () => {
  it("moves to the next event when stepped forward", () => {
    const [model] = update(actions.harmonicAnalysisSteppedForward(), init);
    expect(model.eventIndex).toBe(1);
  });

  it("keeps the rows a note the cursor stood on needs when the cursor moves on", () => {
    const [far] = update(actions.harmonicAnalysisEventChosen(40), init);
    const [model] = update(actions.harmonicAnalysisEventChosen(2), far);
    expect(model.rowsKept).toEqual(
      rowsKeptAt(analysis, 2, undefined, far.rowsKept),
    );
  });

  it("stays on the first event when stepped back from it", () => {
    const [model] = update(actions.harmonicAnalysisSteppedBack(), init);
    expect(model.eventIndex).toBe(0);
  });

  it("stays on the last event when stepped forward from it", () => {
    const [model] = update(actions.harmonicAnalysisSteppedForward(), {
      ...init,
      eventIndex: lastEvent,
    });
    expect(model.eventIndex).toBe(lastEvent);
  });

  it("moves to the first event of a chosen measure", () => {
    const [model] = update(actions.harmonicAnalysisMeasureChosen(3), init);
    expect(analysis.events[model.eventIndex]?.onset).toBe(2);
  });

  it("moves to the first event when a measure before the passage is chosen", () => {
    const [model] = update(actions.harmonicAnalysisMeasureChosen(0), {
      ...init,
      eventIndex: 5,
    });
    expect(model.eventIndex).toBe(0);
  });

  it("moves to the last event when a measure after the passage is chosen", () => {
    const [model] = update(actions.harmonicAnalysisMeasureChosen(10_000), init);
    expect(model.eventIndex).toBe(lastEvent);
  });

  it("chooses a hypothesis", () => {
    const [model] = update(
      actions.harmonicAnalysisHypothesisChosen("key-C"),
      init,
    );
    expect(model.chosenId).toBe("key-C");
  });

  it("lets go of a hypothesis that is chosen again", () => {
    const [model] = update(actions.harmonicAnalysisHypothesisChosen("key-C"), {
      ...init,
      chosenId: "key-C",
    });
    expect(model.chosenId).toBeUndefined();
  });

  it("sounds the notes that begin at the event stepped to", () => {
    const [, effects] = update(
      actions.harmonicAnalysisSteppedForward(),
      loaded,
    );
    expect(effects).toEqual([
      SoundEffect.playNotes(output, [{ midi: 76, durationSeconds: 0.6 }]),
    ]);
  });

  it("sounds the notes of an event that is chosen again", () => {
    const [, effects] = update(actions.harmonicAnalysisEventChosen(0), loaded);
    expect(effects).toEqual([
      SoundEffect.playNotes(output, [{ midi: 72, durationSeconds: 0.6 }]),
    ]);
  });

  it("sounds nothing before the score has loaded", () => {
    const [, effects] = update(actions.harmonicAnalysisSteppedForward(), init);
    expect(effects).toEqual([]);
  });

  it("sounds nothing once the sound is turned off", () => {
    const [quiet] = update(actions.harmonicAnalysisSoundSet(false), loaded);
    const [, effects] = update(actions.harmonicAnalysisSteppedForward(), quiet);
    expect(effects).toEqual([]);
  });
});

describe("harmonicAnalysis update of the tension and next note rows", () => {
  const shown = () =>
    update(actions.harmonicAnalysisTensionAndNextRowsSet(true), init)[0];

  it("hides them at first", () => {
    expect(init.showsTensionAndNextRows).toBe(false);
  });

  it("shows them when turned on", () => {
    expect(shown().showsTensionAndNextRows).toBe(true);
  });

  it("hides them again when turned off", () => {
    const [model] = update(
      actions.harmonicAnalysisTensionAndNextRowsSet(false),
      shown(),
    );
    expect(model.showsTensionAndNextRows).toBe(false);
  });

  it("lets go of a note's tension in the closer look when they are hidden", () => {
    const [inspecting] = update(
      actions.harmonicAnalysisTensionChosen(3),
      shown(),
    );
    const [model] = update(
      actions.harmonicAnalysisTensionAndNextRowsSet(false),
      inspecting,
    );
    expect(model.inspected).toBeUndefined();
  });

  it("keeps them on when the screen is left", () => {
    const [model] = left({
      ...shown(),
      prepared: {
        kind: "Loading",
        opened: { kind: "Passage", place: { name: "sonatina" } },
      },
    } as Model);
    expect(model.showsTensionAndNextRows).toBe(true);
  });
});

describe("harmonicAnalysis update of a folded row", () => {
  const opened = () =>
    update(actions.harmonicAnalysisRowToggled("Phrase"), init)[0];

  it("opens the row", () => {
    expect(opened().rowsOpened.has("Phrase")).toBe(true);
  });

  it("folds it again when toggled once more", () => {
    const [model] = update(
      actions.harmonicAnalysisRowToggled("Phrase"),
      opened(),
    );
    expect(model.rowsOpened.has("Phrase")).toBe(false);
  });
});

describe("harmonicAnalysis update of the reading pointed at", () => {
  it("notes the reading pointed at", () => {
    const [model] = update(
      actions.harmonicAnalysisReadingPointed("chord-C-1"),
      init,
    );
    expect(model.pointedId).toBe("chord-C-1");
  });

  it("forgets it once the pointer leaves", () => {
    const [pointed] = update(
      actions.harmonicAnalysisReadingPointed("chord-C-1"),
      init,
    );
    const [model] = update(
      actions.harmonicAnalysisReadingPointed(undefined),
      pointed,
    );
    expect(model.pointedId).toBeUndefined();
  });
});

describe("harmonicAnalysis update when the window's height changes", () => {
  it("notes that the window has become short", () => {
    const [model] = update(
      actions.harmonicAnalysisShortWindowChanged(true),
      init,
    );
    expect(model.isWindowShort).toBe(true);
  });

  it("keeps the window's height as a passage opens", () => {
    const [model] = openPassage(
      { name: "sonatina", measure: undefined, beat: undefined },
      { ...init, isWindowShort: true },
    );
    expect(model.isWindowShort).toBe(true);
  });
});

describe("harmonicAnalysis subscriptions", () => {
  it("listen for the window becoming short or tall", () => {
    expect(
      subscriptions.some(
        (subscription) =>
          subscription.type === "mediaQuery" &&
          subscription.query === SHORT_WINDOW,
      ),
    ).toBe(true);
  });
});

const triad = { kind: "Term", term: "Triad" } as const;
const anchor = { left: 100, top: 200, right: 140, bottom: 220 };
const elsewhere = { left: 300, top: 400, right: 340, bottom: 420 };
const viewport = { width: 1000, height: 800 };
const explaining = update(
  actions.harmonicAnalysisExplanationChosen(triad, anchor, viewport),
  init,
)[0];

describe("harmonicAnalysis update of the explanation", () => {
  it("opens the explanation that is chosen, by the element that chose it", () => {
    expect(explaining.explanation).toEqual({ topic: triad, anchor, viewport });
  });

  it("closes the explanation when the same element chooses it again", () => {
    const [model] = update(
      actions.harmonicAnalysisExplanationChosen(triad, anchor, viewport),
      explaining,
    );
    expect(model.explanation).toBeUndefined();
  });

  it("moves the explanation to another element that chooses the same term", () => {
    const [model] = update(
      actions.harmonicAnalysisExplanationChosen(triad, elsewhere, viewport),
      explaining,
    );
    expect(model.explanation?.anchor).toEqual(elsewhere);
  });

  it("shows another term in place of the term that was explained", () => {
    const harmony = { kind: "Term", term: "Harmony" } as const;
    const [model] = update(
      actions.harmonicAnalysisExplanationChosen(harmony, anchor, viewport),
      explaining,
    );
    expect(model.explanation?.topic).toEqual(harmony);
  });

  it("closes the explanation when asked to", () => {
    const [model] = update(
      actions.harmonicAnalysisExplanationClosed(),
      explaining,
    );
    expect(model.explanation).toBeUndefined();
  });

  it("closes the explanation when the cursor steps", () => {
    const [model] = update(
      actions.harmonicAnalysisSteppedForward(),
      explaining,
    );
    expect(model.explanation).toBeUndefined();
  });

  it("closes the explanation when a hypothesis is chosen", () => {
    const [model] = update(
      actions.harmonicAnalysisHypothesisChosen("key-C"),
      explaining,
    );
    expect(model.explanation).toBeUndefined();
  });
});

// The first choice works out the engine's analysis, which can take several seconds while other tests run.
describe("harmonicAnalysis update when the other analysis is chosen", () => {
  const chosen = (model: Model) =>
    update(actions.harmonicAnalysisSourceChosen("Engine"), model)[0];

  it("shows the analysis the engine works out", () => {
    expect(chosen(init).source).toBe("Engine");
  }, 60_000);

  it("stays at the same event", () => {
    expect(chosen({ ...init, eventIndex: 7 }).eventIndex).toBe(7);
  });

  it("lets go of the chosen hypothesis, which the other analysis may not have", () => {
    expect(chosen({ ...init, chosenId: "key-G" }).chosenId).toBeUndefined();
  });
});

describe("harmonicAnalysis update at the end of the music", () => {
  const engine = engineClementiSonatina();
  const end = engine.events.length - 1;
  /** The engine's analysis with its score loaded, a note at each step, at the last note. */
  const atLastNote = (): Model =>
    update(
      actions.harmonicAnalysisScoreLoaded(
        engine.events.map((_, index) =>
          step(index, index / 8, [note("RightHand", 60)]),
        ),
      ),
      { ...init, source: "Engine", eventIndex: end - 1 },
    )[0];

  it("steps past the last note to the end", () => {
    const [model] = update(
      actions.harmonicAnalysisSteppedForward(),
      atLastNote(),
    );
    expect(model.eventIndex).toBe(end);
  });

  it("sounds nothing at the end", () => {
    const [, effects] = update(
      actions.harmonicAnalysisSteppedForward(),
      atLastNote(),
    );
    expect(effects).toEqual([]);
  });

  it("lists every change of the note once all of them are asked for", () => {
    const [model] = update(actions.harmonicAnalysisAllChangesShown(), init);
    expect(model.showsAllChanges).toBe(true);
  });

  it("goes back to listing the first few changes at the next note", () => {
    const [model] = update(actions.harmonicAnalysisSteppedForward(), {
      ...init,
      showsAllChanges: true,
    });
    expect(model.showsAllChanges).toBe(false);
  });
});

const placed = (width: number) =>
  update(actions.harmonicAnalysisStepsPlaced([0, 10], width), init)[0];

describe("harmonicAnalysis update of the part of the score drawn", () => {
  const drawn = update(
    actions.harmonicAnalysisStretchDrawn(100, 900),
    placed(1400),
  )[0];

  it("keeps what the score drew", () => {
    expect(drawn.drawn).toEqual({ left: 100, right: 900 });
  });

  it("forgets it when the score places its steps again", () => {
    const [model] = update(
      actions.harmonicAnalysisStepsPlaced([0, 10], 1400),
      drawn,
    );
    expect(model.drawn).toBeUndefined();
  });
});

describe("harmonicAnalysis update of the rows kept, with part of the score drawn", () => {
  const lefts = analysis.events.map((_, index) => index * 10);
  const busy = {
    ...update(
      actions.harmonicAnalysisStretchDrawn(0, 100),
      update(actions.harmonicAnalysisStepsPlaced(lefts, 1000), init)[0],
    )[0],
    rowsKept: {
      lanes: new Map([["Key", 9] as const]),
      lines: new Map(),
      expected: 9,
    },
  };

  it("keeps the rows when the cursor moves within the part drawn", () => {
    const [model] = update(actions.harmonicAnalysisEventChosen(5), busy);
    expect(model.rowsKept.expected).toBe(9);
  });

  it("starts the rows afresh when the cursor moves outside the part drawn", () => {
    const [model] = update(actions.harmonicAnalysisEventChosen(40), busy);
    expect(model.rowsKept).toEqual(noRowsKept);
  });
});

describe("harmonicAnalysis update of what the closer look shows", () => {
  const atNote = (eventIndex: number) => ({ ...init, eventIndex });

  it("shows the tension of a chosen note", () => {
    const [model] = update(actions.harmonicAnalysisTensionChosen(3), atNote(5));
    expect(model.inspected).toEqual({ kind: "Tension", eventIndex: 3 });
  });

  it("lets go of the tension of a note chosen again", () => {
    const [chosen] = update(
      actions.harmonicAnalysisTensionChosen(3),
      atNote(5),
    );
    const [model] = update(actions.harmonicAnalysisTensionChosen(3), chosen);
    expect(model.inspected).toBeUndefined();
  });

  it("shows a chosen expectation", () => {
    const [model] = update(
      actions.harmonicAnalysisExpectationChosen("leading-tone:17"),
      atNote(5),
    );
    expect(model.inspected).toEqual({
      kind: "Expectation",
      expectationId: "leading-tone:17",
    });
  });

  it("goes back to the reading when a reading is chosen", () => {
    const [chosen] = update(
      actions.harmonicAnalysisTensionChosen(3),
      atNote(5),
    );
    const [model] = update(
      actions.harmonicAnalysisHypothesisChosen("key-C"),
      chosen,
    );
    expect(model.inspected).toBeUndefined();
  });

  it("keeps the tension of a note the cursor has passed", () => {
    const [chosen] = update(
      actions.harmonicAnalysisTensionChosen(3),
      atNote(5),
    );
    const [model] = update(actions.harmonicAnalysisSteppedForward(), chosen);
    expect(model.inspected).toEqual({ kind: "Tension", eventIndex: 3 });
  });

  it("lets go of the tension of a note the cursor steps back before", () => {
    const [chosen] = update(
      actions.harmonicAnalysisTensionChosen(3),
      atNote(3),
    );
    const [model] = update(actions.harmonicAnalysisSteppedBack(), chosen);
    expect(model.inspected).toBeUndefined();
  });
});

describe("harmonicAnalysis update of a prepared passage", () => {
  const place = { name: "clementi", measure: 2, beat: 1 };
  const passage = {
    name: "clementi",
    title: "Sonatina",
    composer: "",
    excerpt: "",
    musicXml: "",
    steps: [],
    scoreSteps: [],
    measures: [],
    experts: [],
  };

  it("asks for the passage when it is opened", () => {
    const [, effects] = openPassage(place, init);
    expect(effects).toEqual([loadAnalysisPassage("clementi")]);
  });

  it("asks for the passage's analysis once it is read", () => {
    const [opened] = openPassage(place, init);
    const [, effects] = update(
      actions.harmonicAnalysisPassageLoaded(passage),
      opened,
    );
    expect(effects).toEqual([analysePassage(passage)]);
  });

  /** The page once the passage is read and its analysis is being worked out. */
  const analysing = () =>
    update(
      actions.harmonicAnalysisPassageLoaded(passage),
      openPassage(place, init)[0],
    )[0];

  it("puts the cursor at the measure and beat asked for once the analysis is worked out", () => {
    const [model] = update(
      actions.harmonicAnalysisPassageAnalysed(
        "clementi",
        engineClementiSonatina(),
        1,
      ),
      analysing(),
    );
    expect(engineClementiSonatina().events[model.eventIndex]?.onset).toBe(1);
  });

  it("puts the cursor at the measure and beat asked for once the analysis worked out so far reaches it", () => {
    const whole = engineClementiSonatina();
    const firstMeasure = {
      ...whole,
      events: whole.events.filter((event) => event.onset < 1),
    };
    const [early] = update(
      actions.harmonicAnalysisPassageProgressed("clementi", firstMeasure),
      analysing(),
    );
    const [model] = update(
      actions.harmonicAnalysisPassageProgressed("clementi", whole),
      early,
    );
    expect(whole.events[model.eventIndex]?.onset).toBe(1);
  });

  it("shows the analysis worked out", () => {
    const analysis = engineClementiSonatina();
    const [model] = update(
      actions.harmonicAnalysisPassageAnalysed("clementi", analysis, 1),
      analysing(),
    );
    expect(analysisOf(model)).toBe(analysis);
  });

  it("says why a passage could not be opened", () => {
    const [opened] = openPassage(place, init);
    const [model] = update(
      actions.harmonicAnalysisPassageFailed("clementi", "No such passage."),
      opened,
    );
    expect(model.prepared).toEqual({
      kind: "Failed",
      opened: { kind: "Passage", place },
      reason: "No such passage.",
    });
  });
});

describe("harmonicAnalysis update of an expert's label", () => {
  it("shows a chosen expert's label in the closer look", () => {
    const [model] = update(
      actions.harmonicAnalysisExpertLabelChosen("DCML", "Chords", 2),
      init,
    );
    expect(model.inspected).toEqual({
      kind: "Expert",
      expert: "DCML",
      row: "Chords",
      start: 2,
    });
  });
});

describe("harmonicAnalysis update of a group of rival chords", () => {
  it("opens the group asked for", () => {
    const [model] = update(
      actions.harmonicAnalysisChordGroupToggled(["Gmaj7", "Em7"]),
      init,
    );
    expect(model.openChordGroup).toEqual({
      readingIds: ["Gmaj7", "Em7"],
      showsAll: false,
    });
  });

  it("lists all the readings of the open group when asked", () => {
    const [opened] = update(
      actions.harmonicAnalysisChordGroupToggled(["Gmaj7", "Em7"]),
      init,
    );
    const [model] = update(
      actions.harmonicAnalysisChordGroupAllShown(),
      opened,
    );
    expect(model.openChordGroup?.showsAll).toBe(true);
  });
});

describe("harmonicAnalysis update of a piece from the library", () => {
  const piece = { id: "sonatina", title: "Sonatina", composer: "Clementi" };
  const source = { kind: "Text", musicXml: "<score-partwise/>" } as const;
  const twoMeasures = clementiSteps.filter((each) => each.measureNumber <= 2);
  const score = {
    musicXml: "<score-partwise/>",
    steps: twoMeasures,
    measures: measuresOf([bar([[0, [60]]]), bar([[0, [60]]])]),
  };
  const opened = () => openPiece(piece, source, init)[0];
  const analysing = () =>
    update(
      actions.harmonicAnalysisPieceScoreRead("sonatina", score),
      opened(),
    )[0];
  const soFar = engineClementiSonatina();
  const progressed = () =>
    update(
      actions.harmonicAnalysisPassageProgressed("sonatina", soFar),
      analysing(),
    )[0];

  it("asks for the piece's score when it is opened", () => {
    expect(openPiece(piece, source, init)[1]).toEqual([
      readAnalysisScore("sonatina", source),
    ]);
  });

  it("starts working out the analysis of the piece as written once its score is read", () => {
    const [, effects] = update(
      actions.harmonicAnalysisPieceScoreRead("sonatina", score),
      opened(),
    );
    expect(effects).toEqual([analysePassage(piecePassageOf(piece, score))]);
  });

  it("shows the analysis worked out so far", () => {
    expect(analysisOf(progressed())).toBe(soFar);
  });

  it("keeps the cursor where it was when more of the analysis is worked out", () => {
    const [stepped] = update(
      actions.harmonicAnalysisEventChosen(5),
      progressed(),
    );
    const [model] = update(
      actions.harmonicAnalysisPassageProgressed(
        "sonatina",
        engineClementiSonatina(),
      ),
      stepped,
    );
    expect(model.eventIndex).toBe(5);
  });

  it("keeps the cursor within the part worked out so far", () => {
    const [model] = update(
      actions.harmonicAnalysisEventChosen(10_000),
      progressed(),
    );
    expect(model.eventIndex).toBe(soFar.events.length - 1);
  });

  it("keeps the cursor within the part worked out so far when a later measure is chosen", () => {
    const [model] = update(
      actions.harmonicAnalysisMeasureChosen(400),
      progressed(),
    );
    expect(model.eventIndex).toBe(soFar.events.length - 1);
  });

  it("ignores news of a passage it no longer shows", () => {
    const [model] = update(
      actions.harmonicAnalysisPassageProgressed("another", soFar),
      analysing(),
    );
    expect(analysisOf(model)).not.toBe(soFar);
  });

  it("shows the whole analysis once it is worked out", () => {
    const whole = engineClementiSonatina();
    const [model] = update(
      actions.harmonicAnalysisPassageAnalysed("sonatina", whole, 3),
      progressed(),
    );
    expect(analysisOf(model)).toBe(whole);
  });

  it("says when the analysis could not be worked out", () => {
    const [model] = update(
      actions.harmonicAnalysisPassageFailed("sonatina", "Out of notes."),
      analysing(),
    );
    expect(model.prepared?.kind).toBe("Failed");
  });

  it("stops the work when the screen is left while it is under way", () => {
    expect(left(progressed())[1]).toEqual([stopAnalysis()]);
  });

  it("lets go of the analysis when the screen is left", () => {
    expect(left(progressed())[0].prepared).toBeUndefined();
  });
});
