/** Turns what the platform gives back into actions. */
import type { Result } from "#core/result.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";

/** The action for data read from outside the app, or the action that reports why it could not be read. */
export function orUndecodable<T>(
  decoded: Result<string, T>,
  toAction: (value: T) => AppAction,
): AppAction {
  return decoded.ok
    ? toAction(decoded.value)
    : actions.appOutsideDataUndecodable(decoded.error);
}

/** The reason a promise was rejected, as text. */
export function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
