/**
 * Where the app stands with the assistant: the result of checking the connection, and the progress
 * of a request about one piece.
 */
import * as D from "#core/decode.ts";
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

export const connectionDecoder: D.Decoder<Connection> = D.andThen(
  (status: string): D.Decoder<Connection> => {
    switch (status) {
      case "reachable":
        return D.map(
          (value: readonly string[]): Connection => ({
            kind: "Reachable",
            value,
          }),
          D.field("models", D.list(D.string)),
        );
      case "refused":
        return D.succeed({ kind: "PasswordRefused" });
      default:
        return D.map(
          (value: string): Connection => ({ kind: "Unreachable", value }),
          D.field("reason", D.string),
        );
    }
  },
  D.field("status", D.string),
);
