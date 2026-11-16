import { describe, expect, it } from "vitest";
import { actions } from "#state/app/appAction.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import { note, step } from "#state/fixtures.ts";
import { clementiSonatina as analysis } from "#state/harmonicAnalysis/clementiSonatina.ts";
import {
  init,
  type Model,
  USUAL_ZOOM,
  update as updateWith,
} from "#state/page/harmonicAnalysis.ts";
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

  it("shows the help in place of a term that was explained", () => {
    const [model] = update(
      actions.harmonicAnalysisExplanationChosen(
        { kind: "ReadingsHelp" },
        anchor,
        viewport,
      ),
      explaining,
    );
    expect(model.explanation?.topic).toEqual({ kind: "ReadingsHelp" });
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

  it("closes the explanation when another way of hearing is chosen", () => {
    const [model] = update(
      actions.harmonicAnalysisInterpretationChosen({ kind: "Everything" }),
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

describe("harmonicAnalysis update of the whole passage", () => {
  it("fits a passage wider than its box", () => {
    const [model] = update(
      actions.harmonicAnalysisWholePassageSet(true, 700),
      placed(1400),
    );
    expect(model.passageZoom).toBe(35);
  });

  it("never enlarges the score past the usual zoom", () => {
    const [model] = update(
      actions.harmonicAnalysisWholePassageSet(true, 2000),
      placed(1400),
    );
    expect(model.passageZoom).toBe(USUAL_ZOOM);
  });

  it("never shrinks the score below the smallest zoom", () => {
    const [model] = update(
      actions.harmonicAnalysisWholePassageSet(true, 100),
      placed(1400),
    );
    expect(model.passageZoom).toBe(30);
  });

  it("forgets where the steps were placed when the zoom changes", () => {
    const [model] = update(
      actions.harmonicAnalysisWholePassageSet(true, 700),
      placed(1400),
    );
    expect(model.placement).toBeUndefined();
  });

  it("keeps where the steps were placed when the passage already fits at the usual zoom", () => {
    const [model] = update(
      actions.harmonicAnalysisWholePassageSet(true, 2000),
      placed(1400),
    );
    expect(model.placement).toBeDefined();
  });

  it("returns to the usual zoom when turned off", () => {
    const [fitted] = update(
      actions.harmonicAnalysisWholePassageSet(true, 700),
      placed(1400),
    );
    const [model] = update(
      actions.harmonicAnalysisWholePassageSet(false, 700),
      fitted,
    );
    expect(model.passageZoom).toBeUndefined();
  });

  describe("before the score has reported its positions", () => {
    const [waiting] = update(
      actions.harmonicAnalysisWholePassageSet(true, 700),
      init,
    );

    it("leaves the zoom as it is", () => {
      expect(waiting.passageZoom).toBeUndefined();
    });

    it("fits the passage once the positions arrive", () => {
      const [model] = update(
        actions.harmonicAnalysisStepsPlaced([0, 10], 1400),
        waiting,
      );
      expect(model.passageZoom).toBe(35);
    });
  });

  describe("once the fitted score has been drawn", () => {
    const [fitted] = update(
      actions.harmonicAnalysisWholePassageSet(true, 700),
      placed(1400),
    );

    it("shrinks the score again if it came out wider than its box", () => {
      const [model] = update(
        actions.harmonicAnalysisStepsPlaced([0, 10], 720),
        fitted,
      );
      expect(model.passageZoom).toBe(34);
    });

    it("leaves a score that fits as it is, with its positions", () => {
      const [model] = update(
        actions.harmonicAnalysisStepsPlaced([0, 10], 690),
        fitted,
      );
      expect([model.passageZoom, model.placement?.width]).toEqual([35, 690]);
    });

    it("fits the passage again when its box changes width", () => {
      const [drawn] = update(
        actions.harmonicAnalysisStepsPlaced([0, 10], 700),
        fitted,
      );
      const [model] = update(
        actions.harmonicAnalysisWholePassageSet(true, 650),
        drawn,
      );
      expect(model.passageZoom).toBe(32);
    });
  });
});
