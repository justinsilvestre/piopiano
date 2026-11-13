import { describe, expect, it } from "vitest";
import { actions } from "#state/app/appAction.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import { note, step } from "#state/fixtures.ts";
import {
  init as example,
  type Model,
  type Open,
  showingExample,
  update as updateWith,
} from "#state/page/harmonicAnalysis.ts";
import { session } from "#state/page/harmonicAnalysisFixtures.ts";

const output = session.data.settings.soundOutput;
if (example.kind !== "Open") throw new Error("The example opens at once.");
const init: Open = example;

/** Applies an action to the page while it is open, and gives it back open. */
function update(
  action: Parameters<typeof updateWith>[1],
  model: Model,
): readonly [Open, ReturnType<typeof updateWith>[1]] {
  const [next, effects] = updateWith(session, action, model);
  if (next.kind !== "Open") throw new Error("The page is no longer open.");
  return [next, effects];
}

/** The page once its score is drawn, with one note at each of the first two events. */
const loaded = update(
  actions.harmonicAnalysisScoreLoaded([
    step(0, 0, [note("RightHand", 72)]),
    step(1, 0.25, [note("RightHand", 76)]),
  ]),
  init,
)[0];

const { analysis } = init;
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

  it("moves to the first event of a measure chosen by its position in the drawn score", () => {
    const [model] = update(actions.harmonicAnalysisMeasureChosen(2), init);
    expect(analysis.events[model.eventIndex]?.onset).toBe(2);
  });

  it("records where and when in the music the score sheet's cursor stops", () => {
    const [model] = update(
      actions.harmonicAnalysisStepsPlaced({
        lefts: [10, 30],
        measureIndexes: [0, 2],
        offsets: [0, 0.25],
        width: 80,
      }),
      init,
    );
    expect(model.sheet?.drawn).toEqual({
      times: [0, 2.25],
      lefts: [10, 30],
      width: 80,
    });
  });

  it("asks for no other stretch of the example, which is drawn whole", () => {
    const [model, effects] = update(
      actions.harmonicAnalysisEventChosen(lastEvent),
      init,
    );
    expect([model.awaited, effects]).toEqual([undefined, []]);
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
      actions.harmonicAnalysisReadingChosen({ kind: "Everything" }),
      explaining,
    );
    expect(model.explanation).toBeUndefined();
  });
});

describe("showingExample", () => {
  it("keeps the example as it is, cursor and all", () => {
    const [moved] = update(actions.harmonicAnalysisSteppedForward(), init);
    expect(showingExample(moved)).toBe(moved);
  });

  it("goes back to the example from a piece", () => {
    const waiting: Model = {
      kind: "Loading",
      subject: { ...init.subject, pieceId: "piece" },
    };
    expect(showingExample(waiting)).toBe(example);
  });
});
