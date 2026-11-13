/**
 * How the app reaches the assistant: the user's own language model server. The password is kept
 * apart from these settings, so that it never enters a bundle.
 */
import { z } from "zod";
import type { Json } from "#core/json.ts";

export type Assistant = Readonly<{
  enabled: boolean;
  serverUrl: string;
  username: string;
  model: string;
  fillNewPieces: boolean;
}>;

export const default_: Assistant = {
  enabled: false,
  serverUrl: "",
  username: "",
  model: "",
  fillNewPieces: false,
};

/** Whether the assistant is turned on and has a server and a model to ask. */
export function isReady(assistant: Assistant): boolean {
  return (
    assistant.enabled &&
    assistant.serverUrl.trim() !== "" &&
    assistant.model !== ""
  );
}

export function encode(assistant: Assistant): Json {
  return {
    enabled: assistant.enabled,
    serverUrl: assistant.serverUrl,
    username: assistant.username,
    model: assistant.model,
    fillNewPieces: assistant.fillNewPieces,
  };
}

export const schema = z.object({
  enabled: z.boolean(),
  serverUrl: z.string(),
  username: z.string(),
  model: z.string(),
  fillNewPieces: z.boolean(),
}) satisfies z.ZodType<Assistant>;
