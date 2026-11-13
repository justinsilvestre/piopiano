/**
 * The scales home: the level picker, the level's scales and arpeggios with their standing, what the app does not judge, and the level check once unlocked.
 * Everything shown is worked out from the session. The view is in `ScalesView`.
 */

import { ActionType } from "#state/app/actionType.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import { dispatch } from "#state/app/effect.ts";
import { type Update, updated } from "#state/app/updated.ts";
import * as Scales from "#state/scales.ts";
import type { Session } from "#state/session.ts";

export type Model = Readonly<Record<string, never>>;

export const init: Model = {};

export function update(
  session: Session,
  action: AppAction,
  model: Model,
): Update<Model> {
  switch (action.type) {
    case ActionType.SCALES_LEVEL_CHOSEN: {
      const dailyGoal =
        session.data.scales?.dailyGoal ?? Scales.defaultDailyGoal;
      return updated(
        model,
        dispatch(
          actions.scalesSaveScalesRequested({
            level: action.level,
            levelSetAt: session.now,
            dailyGoal,
          }),
        ),
      );
    }
    default:
      return updated(model);
  }
}
