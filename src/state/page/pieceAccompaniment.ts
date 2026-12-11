/**
 * The app's playing of the hands the user is not practicing in a Learn run with one hand, and the cursor
 * moves that keep pace with it through the steps where the practiced hand has nothing to play.
 */
import { actions } from "#state/app/appAction.ts";
import { delay, type Effect } from "#state/app/effect.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import * as Schedule from "#state/score/schedule.ts";
import type { Step } from "#state/score/step.ts";
import type { SoundOutput } from "#state/settings.ts";

/** Sounds the notes of the hands in `options` for the steps just passed, at their tempo. */
export function sounds(
  output: SoundOutput,
  options: Schedule.Options,
  passed: readonly Step[],
): readonly Effect[] {
  const schedule = Schedule.build(options, passed).filter(
    (step) => step.notes.length > 0,
  );
  return schedule.length === 0
    ? []
    : [SoundEffect.playSequence(output, schedule)];
}

/**
 * Where the cursor goes as soon as the user has played the first of the steps just passed:
 * it stays there while the other hand plays on, or else goes to the next step to play.
 */
export function cursorAfter(passed: readonly Step[], next: Step): number {
  return passed.length > 1 ? (passed[0]?.index ?? next.index) : next.index;
}

/** Moves the cursor to each later step just passed, and then to the next step to play, as the music reaches it. */
export function cursorMoves(
  options: Schedule.Options,
  passed: readonly Step[],
  next: Step,
): readonly Effect[] {
  if (passed.length < 2) return [];
  return Schedule.build(options, [...passed, next])
    .slice(1)
    .map((step) =>
      delay(
        Math.round(step.atSeconds * 1000),
        actions.pieceAccompanimentReached(step.index, next.index),
      ),
    );
}
