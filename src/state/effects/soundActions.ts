import type { Posix } from "#core/time.ts";
import { ActionType } from "#state/app/actionType.ts";

export const soundActions = {
  /** The playback's sound started; its timeline begins at `originMs`. */
  playbackStarted: (originMs: Posix) =>
    ({ type: ActionType.PLAYBACK_STARTED, originMs }) as const,
  /** The step with the given index in the score was heard. */
  playbackStepReached: (index: number) =>
    ({ type: ActionType.PLAYBACK_STEP_REACHED, index }) as const,
  playbackEnded: () => ({ type: ActionType.PLAYBACK_ENDED }) as const,
};

export type SoundAction = ReturnType<
  (typeof soundActions)[keyof typeof soundActions]
>;
