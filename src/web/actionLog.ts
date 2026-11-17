import type { Middleware } from "@reduxjs/toolkit";
import { ActionType } from "#state/app/actionType.ts";
import { summarize } from "#web/diagnostics-log.ts";

/** Actions too frequent to be worth keeping, since they would push everything else out of the log. */
const UNRECORDED_TYPES: ReadonlySet<string> = new Set([
  ActionType.APP_TICK,
  ActionType.PLAYBACK_STEP_REACHED,
]);

/**
 * Actions that carry an analysis worked out on the device or a whole score, which are far too large to write out:
 * writing them out would take long and much memory before the record is cut to length.
 */
const LARGE_TYPES: ReadonlySet<string> = new Set([
  ActionType.HARMONIC_ANALYSIS_PASSAGE_LOADED,
  ActionType.HARMONIC_ANALYSIS_PIECE_SCORE_READ,
  ActionType.HARMONIC_ANALYSIS_PASSAGE_PROGRESSED,
  ActionType.HARMONIC_ANALYSIS_PASSAGE_ANALYSED,
]);

export function isWorthRecording(action: { type: string }): boolean {
  return !UNRECORDED_TYPES.has(action.type);
}

/** What is written of an action: all of it, or, for an action too large to write out, its type and the name of what it is about. */
export function recordedPart(action: { type: string }): object {
  if (!LARGE_TYPES.has(action.type)) return action;
  const { name, pieceId } = action as { name?: unknown; pieceId?: unknown };
  return {
    type: action.type,
    ...(name === undefined ? {} : { name }),
    ...(pieceId === undefined ? {} : { pieceId }),
  };
}

/** Records the actions the app handles, each written as JSON and cut to `maxLength` characters. */
export function createActionLog(
  record: (kind: string, detail: string) => void,
  maxLength: number,
): Middleware {
  return () => (next) => (action) => {
    if (isAction(action) && isWorthRecording(action))
      record("action", summarize(recordedPart(action), maxLength));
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
