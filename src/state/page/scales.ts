/**
 * The scales home: the level picker, the level's scales and arpeggios with their standing, what the app does not judge, and the level check once unlocked.
 * Everything shown is worked out from the session. The view is in `ScalesView`.
 */

import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { type PageUpdate, pageUpdated } from "#state/app/pageUpdate.ts";
import * as Scales from "#state/scales.ts";
import type { Session } from "#state/session.ts";

export type Model = Readonly<Record<string, never>>;

export const init: Model = {};

/** What the page asks of the app: to keep the scales settings and level. */
export type AppRequest = {
  readonly kind: "SaveScales";
  readonly scales: Scales.Scales;
};

export function update(
  session: Session,
  action: AppAction,
  model: Model,
): PageUpdate<Model, AppRequest> {
  switch (action.type) {
    case ActionType.SCALES_LEVEL_CHOSEN: {
      const dailyGoal =
        session.data.scales?.dailyGoal ?? Scales.defaultDailyGoal;
      return pageUpdated(
        model,
        [],
        [
          {
            kind: "SaveScales",
            scales: {
              level: action.level,
              levelSetAt: session.now,
              dailyGoal,
            },
          },
        ],
      );
    }
    default:
      return pageUpdated(model);
  }
}
