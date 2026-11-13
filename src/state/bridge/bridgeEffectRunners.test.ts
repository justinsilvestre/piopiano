import { type AppAction, actions } from "#state/app/appAction.ts";
import type { Effects } from "#state/app/effects.ts";
import { createFakeEffects } from "#state/app/fakeEffects.ts";
import { runEffect } from "#state/app/runEffect.ts";
import type { BridgeEffect } from "#state/bridge/bridgeEffect.ts";
import type { PlaybackListener } from "#state/bridge/bridges.ts";
import * as Declared from "#state/library/declared.ts";

/** Lets the promises the platform has settled run their callbacks. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Runs an effect on a platform that answers as `answers` says, and gives the actions it reports once settled. */
async function reported(effect: BridgeEffect, answers: Partial<Effects>) {
  const dispatched: AppAction[] = [];
  const { effects } = createFakeEffects(answers);
  runEffect(effect, { effects, dispatch: (action) => dispatched.push(action) });
  await settle();
  return dispatched;
}

describe("bridgeEffectRunners", () => {
  it("reports a storage write that fails, with the reason", async () => {
    expect(
      await reported(
        { type: "putRecord", store: "Pieces", record: {} },
        { putRecord: () => Promise.reject(new Error("full")) },
      ),
    ).toEqual([actions.bridgeStorageFailed("full")]);
  });

  it("reports the progress of a playback", async () => {
    const playing = (listener: PlaybackListener) => {
      listener.started(1000);
      listener.reached(4);
      listener.ended();
    };
    expect(
      await reported(
        {
          type: "startPlayback",
          playback: {
            output: { kind: "BuiltInSynth" },
            loop: false,
            steps: [],
            clicks: [],
          },
        },
        { startPlayback: (_playback, listener) => playing(listener) },
      ),
    ).toEqual([
      actions.bridgePlaybackStarted(1000),
      actions.bridgePlaybackPosition(4),
      actions.bridgePlaybackEnded(),
    ]);
  });

  it("reports a score that cannot be extracted for its piece", async () => {
    expect(
      await reported(
        {
          type: "extractScore",
          pieceId: "p1",
          score: { kind: "Text", musicXml: "" },
        },
        { extractScore: () => Promise.reject(new Error("broken")) },
      ),
    ).toEqual([actions.bridgeScoreExtractFailed("p1")]);
  });

  it("reports the built-in pieces once their files are read", async () => {
    expect(
      await reported(
        { type: "listBuiltIns" },
        {
          listBuiltIns: () =>
            Promise.resolve({
              entries: [],
              collections: [],
              grades: undefined,
            }),
        },
      ),
    ).toEqual([actions.bridgeBuiltInsListed([], [], undefined)]);
  });

  it("reports built-in files that cannot be read as undecodable", async () => {
    const [action] = await reported(
      { type: "listBuiltIns" },
      {
        listBuiltIns: () =>
          Promise.resolve({ entries: "?", collections: [], grades: undefined }),
      },
    );
    expect(action?.type).toBe(actions.appOutsideDataUndecodable("").type);
  });

  it("reports scores picked together, then each file turned down", async () => {
    const score = { name: "a.xml", musicXml: "<x/>", declared: Declared.none };
    const rejection = { name: "b.txt", reason: "not a score" };
    expect(
      await reported(
        { type: "pickScores" },
        {
          pickScores: () =>
            Promise.resolve({ scores: [score], rejections: [rejection] }),
        },
      ),
    ).toEqual([
      actions.bridgeScoresPicked([score]),
      actions.bridgeFileRejected(rejection),
    ]);
  });
});
