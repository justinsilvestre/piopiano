import { actions } from "#state/app/appAction.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { isWorthRecording, recordedPart } from "#web/actionLog.ts";

describe("isWorthRecording", () => {
  it("keeps the app's own actions", () => {
    expect(isWorthRecording(actions.appNoticeDismissed())).toBe(true);
  });

  it("keeps the pages' actions", () => {
    expect(isWorthRecording(actions.homeMenuClosed())).toBe(true);
  });

  it("leaves out the clock's ticks", () => {
    expect(isWorthRecording(actions.appTick(0))).toBe(false);
  });

  it("keeps outside events", () => {
    expect(isWorthRecording(actions.playbackEnded())).toBe(true);
  });

  it("leaves out the playback's progress", () => {
    expect(isWorthRecording(actions.playbackStepReached(3))).toBe(false);
  });
});

describe("recordedPart", () => {
  it("keeps an action whole", () => {
    expect(recordedPart(actions.homeMenuClosed())).toEqual(
      actions.homeMenuClosed(),
    );
  });

  it("keeps only the type and the passage of an analysis worked out on the device, which is too large to write out", () => {
    const analysis = engineClementiSonatina();
    expect(
      recordedPart(
        actions.harmonicAnalysisPassageAnalysed("minuet", analysis, 2),
      ),
    ).toEqual({ type: "harmonicAnalysis/passageAnalysed", name: "minuet" });
  });
});
