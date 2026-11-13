import { actions } from "#state/app/appAction.ts";
import type { EffectRunners } from "#state/app/effectRunner.ts";
import type { SoundEffect } from "#state/effects/soundEffects.ts";

export const soundEffectRunners = {
  playNotes: ({ output, notes }, { effects }) =>
    effects.playNotes(output, notes),
  playSequence: ({ output, steps }, { effects }) =>
    effects.playSequence(output, steps),
  stopSounds: (_effect, { effects }) => effects.stopSounds(),
  startPlayback: ({ playback }, { effects, dispatch }) =>
    effects.startPlayback(playback, {
      started: (origin) => dispatch(actions.playbackStarted(origin)),
      reached: (index) => dispatch(actions.playbackStepReached(index)),
      ended: () => dispatch(actions.playbackEnded()),
    }),
  setPlaybackClicks: ({ clicks }, { effects }) =>
    effects.setPlaybackClicks(clicks),
  startMetronome: ({ beat }, { effects }) => effects.startMetronome(beat),
  stopPlayback: (_effect, { effects }) => effects.stopPlayback(),
} satisfies EffectRunners<SoundEffect>;
