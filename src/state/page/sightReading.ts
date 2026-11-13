/**
 * The sight-reading home: today's set, the level and its patterns, the level check, the history, and the options.
 * Everything shown is worked out from the session; the page keeps only which panels are open and how much of the history is shown.
 * The view is in `SightReadingView`.
 */

import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { type PageUpdate, pageUpdated } from "#state/app/pageUpdate.ts";
import type { Session } from "#state/session.ts";
import type { Request } from "#state/sightReading/request.ts";
import * as SightReading from "#state/sightReading.ts";

export type Model = Readonly<{
  openPatternId: string | undefined;
  optionsOpen: boolean;
  entriesShown: number;
}>;

/** What the page asks of the app: to begin exercises, and to keep the sight-reading settings and level. */
export type AppRequest =
  | { readonly kind: "BeginExercises"; readonly request: Request }
  | {
      readonly kind: "SaveSightReading";
      readonly sightReading: SightReading.SightReading;
    };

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
): PageUpdate<Model, AppRequest> {
  switch (action.type) {
    case ActionType.SIGHT_READING_LEVEL_CHOSEN: {
      const current = session.data.sightReading ?? SightReading.default_;
      return pageUpdated(
        { ...model, openPatternId: undefined },
        [],
        [
          {
            kind: "SaveSightReading",
            sightReading: {
              ...current,
              level: action.level,
              levelSetAt: session.now,
            },
          },
        ],
      );
    }
    case ActionType.SIGHT_READING_OPTIONS_CHANGED:
      return pageUpdated(
        model,
        [],
        [{ kind: "SaveSightReading", sightReading: action.sightReading }],
      );
    case ActionType.SIGHT_READING_PATTERN_TOGGLED:
      return pageUpdated({
        ...model,
        openPatternId: toggle(action.id, model.openPatternId),
      });
    case ActionType.SIGHT_READING_OPTIONS_TOGGLED:
      return pageUpdated({ ...model, optionsOpen: !model.optionsOpen });
    case ActionType.SIGHT_READING_MORE_ENTRIES_PRESSED:
      return pageUpdated({
        ...model,
        entriesShown: model.entriesShown + entriesPerPage,
      });
    case ActionType.SIGHT_READING_BEGIN_PRESSED:
      return pageUpdated(
        model,
        [],
        [{ kind: "BeginExercises", request: action.request }],
      );
    default:
      return pageUpdated(model);
  }
}

function toggle(id: string, open: string | undefined): string | undefined {
  return open === id ? undefined : id;
}
