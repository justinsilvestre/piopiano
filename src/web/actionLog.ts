import type { Middleware } from "@reduxjs/toolkit";
import { ActionType } from "#state/app/actionType.ts";
import { summarize } from "#web/diagnostics-log.ts";

/** Actions too frequent to be worth keeping, since they would push everything else out of the log. */
const UNRECORDED_TYPES: ReadonlySet<string> = new Set([
  ActionType.APP_TICK,
  ActionType.BRIDGE_PLAYBACK_POSITION,
]);

export function isWorthRecording(action: { type: string }): boolean {
  return !UNRECORDED_TYPES.has(action.type);
}

/** Records the actions the app handles, each written as JSON and cut to `maxLength` characters. */
export function createActionLog(
  record: (kind: string, detail: string) => void,
  maxLength: number,
): Middleware {
  return () => (next) => (action) => {
    if (isAction(action) && isWorthRecording(action))
      record("action", summarize(action, maxLength));
    return next(action);
  };
}

function isAction(value: unknown): value is { type: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { type?: unknown }).type === "string"
  );
}
