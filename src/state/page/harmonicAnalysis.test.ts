import { describe, expect, it } from "vitest";
import { actions } from "#state/app/appAction.ts";
import { analysis, init, update } from "#state/page/harmonicAnalysis.ts";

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
});
