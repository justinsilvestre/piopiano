/**
 * The sight-reading home: today's set, the level and its patterns, the level check, the history, and the options.
 * Everything shown is worked out from the session; the page keeps only which panels are open and how much of the history is shown.
 * The view is in `SightReadingView`.
 */

import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { dispatch } from "#state/app/effect.ts";
import { type Update, updated } from "#state/app/updated.ts";
import type { Session } from "#state/session.ts";
import * as SightReading from "#state/sightReading.ts";

export type Model = Readonly<{
  openPatternId: string | undefined;
  optionsOpen: boolean;
  entriesShown: number;
}>;

/** How many recent exercises the history shows at first, and how many more each time the user asks. */
export const entriesPerPage = 5;

export const init: Model = {
  openPatternId: undefined,
  optionsOpen: false,
  entriesShown: entriesPerPage,
};

export function update(
  session: Session,
  action: AppAction,
  model: Model,
): Update<Model> {
  switch (action.type) {
    case ActionType.SIGHT_READING_LEVEL_CHOSEN: {
      const current = session.data.sightReading ?? SightReading.default_;
      return updated(
        { ...model, openPatternId: undefined },
        dispatch(
          actions.sightReadingSaveSightReadingRequested({
            ...current,
            level: action.level,
            levelSetAt: session.now,
          }),
        ),
      );
    }
    case ActionType.SIGHT_READING_OPTIONS_CHANGED:
      return updated(
        model,
        dispatch(
          actions.sightReadingSaveSightReadingRequested(action.sightReading),
        ),
      );
    case ActionType.SIGHT_READING_PATTERN_TOGGLED:
      return updated({
        ...model,
        openPatternId: toggle(action.id, model.openPatternId),
      });
    case ActionType.SIGHT_READING_OPTIONS_TOGGLED:
      return updated({ ...model, optionsOpen: !model.optionsOpen });
    case ActionType.SIGHT_READING_MORE_ENTRIES_PRESSED:
      return updated({
        ...model,
        entriesShown: model.entriesShown + entriesPerPage,
      });
    case ActionType.SIGHT_READING_BEGIN_PRESSED:
      return updated(
        model,
        dispatch(actions.sightReadingBeginExercisesRequested(action.request)),
      );
    default:
      return updated(model);
  }
}

function toggle(id: string, open: string | undefined): string | undefined {
  return open === id ? undefined : id;
}
