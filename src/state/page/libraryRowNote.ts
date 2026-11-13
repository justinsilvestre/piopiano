/** Which note about the assistant, if any, a user's own piece shows on its row. */
import type { Status } from "#state/assistant/status.ts";

export type Note =
  | { kind: "NoNote" }
  | { kind: "Filling" }
  | { kind: "CouldNotFill"; canRetry: boolean }
  | { kind: "NeedsReview" };

/** `hasFilledDetails` tells whether the assistant filled in details that the user has not yet reviewed. */
export function which({
  assistantReady,
  status,
  hasFilledDetails,
}: {
  assistantReady: boolean;
  status: Status | undefined;
  hasFilledDetails: boolean;
}): Note {
  if (status?.kind === "Reading" && status.value === "FillIn")
    return { kind: "Filling" };
  if (status?.kind === "Asking" && status.purpose === "FillIn")
    return { kind: "Filling" };
  if (status?.kind === "Failed" && status.value === "FillIn")
    return { kind: "CouldNotFill", canRetry: assistantReady };
  return hasFilledDetails ? { kind: "NeedsReview" } : { kind: "NoNote" };
}
