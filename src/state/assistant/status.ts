/**
 * Where the app stands with the assistant: the result of checking the connection, and the progress
 * of a request about one piece.
 */
import { z } from "zod";
import type { Proposals } from "#state/assistant/reply.ts";
import type { Declared } from "#state/library/declared.ts";

export type Connection =
  | { kind: "Reachable"; value: readonly string[] }
  | { kind: "Unreachable"; value: string }
  | { kind: "PasswordRefused" };

/**
 * Why the assistant is asked about a piece: to fill in the details of a piece just added, or to
 * propose details the user can keep or not.
 */
export type Purpose = "FillIn" | "Propose";

/** `Reading` waits for the text the file declares, which is then sent to the assistant in `Asking`. */
export type Status =
  | { kind: "Reading"; value: Purpose }
  | { kind: "Asking"; purpose: Purpose; declared: Declared }
  | { kind: "Failed"; value: Purpose }
  | ({ kind: "Proposed" } & Proposals);

/** Reads the result of checking the connection. Any status other than "reachable" or "refused" carries the reason the server could not be reached. */
export const connectionSchema = z.union([
  z
    .object({ status: z.literal("reachable"), models: z.array(z.string()) })
    .transform(
      ({ models }): Connection => ({ kind: "Reachable", value: models }),
    ),
  z
    .object({ status: z.literal("refused") })
    .transform((): Connection => ({ kind: "PasswordRefused" })),
  z
    .object({
      status: z.string().refine((status) => status !== "reachable"),
      reason: z.string(),
    })
    .transform(
      ({ reason }): Connection => ({ kind: "Unreachable", value: reason }),
    ),
]);
