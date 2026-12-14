/** The way of working with a score that the piece page opens in: the one the user last chose. */
import type { z } from "zod";
import type { Json } from "#core/json.ts";
import { lookup } from "#core/schema.ts";

/** The three ways of working with the score. One of them is always current, even while nothing runs. */
export type PieceMode = "Listen" | "Learn" | "Perform";

export const default_: PieceMode = "Listen";

export function encode(pieceMode: PieceMode): Json {
  switch (pieceMode) {
    case "Listen":
      return "listen";
    case "Learn":
      return "learn";
    case "Perform":
      return "perform";
  }
}

export const schema = lookup({
  listen: "Listen",
  learn: "Learn",
  perform: "Perform",
}) satisfies z.ZodType<PieceMode>;
