import { ActionType } from "#state/app/actionType.ts";

/** The actions of the app header. */
export const headerActions = {
  headerSearchTyped: (search: string) =>
    ({ type: ActionType.HEADER_SEARCH_TYPED, search }) as const,
};

export type HeaderAction = ReturnType<
  (typeof headerActions)[keyof typeof headerActions]
>;

export const isHeaderAction = (action: {
  type: string;
}): action is HeaderAction => action.type.startsWith("header/");
