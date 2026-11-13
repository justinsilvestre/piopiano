import type { Effect } from "#state/app/effect.ts";

/** The next state, and the effects to perform once it is in place. */
export type Update<S, E = Effect> = readonly [S, readonly E[]];

/** Pairs the next state with its effects, keeping literal types so inline effects need no annotation. */
export const updated = <S, const Es extends readonly Effect[]>(
  state: S,
  ...effects: Es
): Update<S, Es[number]> => [state, effects] as const;
