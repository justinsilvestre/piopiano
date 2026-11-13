import type { Effect } from "#state/app/effect.ts";

/**
 * What a page's update gives back: its next state, the effects to perform, and the changes to shared data it asks the app to make.
 * The app applies the requests within the same update, so the page and the shared data change together.
 */
export type PageUpdate<S, R> = readonly [
  state: S,
  effects: readonly Effect[],
  requests: readonly R[],
];

export const pageUpdated = <S, R = never>(
  state: S,
  effects: readonly Effect[] = [],
  requests: readonly R[] = [],
): PageUpdate<S, R> => [state, effects, requests];
