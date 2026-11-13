import { actions } from "#state/app/appAction.ts";
import { isWorthRecording } from "#web/actionLog.ts";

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
