import { ActionType } from "#state/app/actionType.ts";
import type { Request } from "#state/sightReading/request.ts";
import type { SightReading } from "#state/sightReading.ts";

/** The actions of the sight-reading home. */
export const sightReadingActions = {
  sightReadingLevelChosen: (level: number) =>
    ({ type: ActionType.SIGHT_READING_LEVEL_CHOSEN, level }) as const,
  sightReadingOptionsChanged: (sightReading: SightReading) =>
    ({
      type: ActionType.SIGHT_READING_OPTIONS_CHANGED,
      sightReading,
    }) as const,
  sightReadingPatternToggled: (id: string) =>
    ({ type: ActionType.SIGHT_READING_PATTERN_TOGGLED, id }) as const,
  sightReadingOptionsToggled: () =>
    ({ type: ActionType.SIGHT_READING_OPTIONS_TOGGLED }) as const,
  sightReadingMoreEntriesPressed: () =>
    ({ type: ActionType.SIGHT_READING_MORE_ENTRIES_PRESSED }) as const,
  sightReadingBeginPressed: (request: Request) =>
    ({ type: ActionType.SIGHT_READING_BEGIN_PRESSED, request }) as const,
  /** Asks the app to start exercises for the request. */
  sightReadingBeginExercisesRequested: (request: Request) =>
    ({
      type: ActionType.SIGHT_READING_BEGIN_EXERCISES_REQUESTED,
      request,
    }) as const,
  /** Asks the app to store the user's sight-reading level and options. */
  sightReadingSaveSightReadingRequested: (sightReading: SightReading) =>
    ({
      type: ActionType.SIGHT_READING_SAVE_SIGHT_READING_REQUESTED,
      sightReading,
    }) as const,
};

export type SightReadingAction = ReturnType<
  (typeof sightReadingActions)[keyof typeof sightReadingActions]
>;

export const isSightReadingAction = (action: {
  type: string;
}): action is SightReadingAction => action.type.startsWith("sightReading/");
