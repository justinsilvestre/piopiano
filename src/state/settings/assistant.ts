/**
 * How the app reaches the assistant: the user's own language model server. The password is kept
 * apart from these settings, so that it never enters a bundle.
 */
import * as D from "#core/decode.ts";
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

export const decoder: D.Decoder<Assistant> = D.combine<Assistant>({
  enabled: D.field("enabled", D.bool),
  serverUrl: D.field("serverUrl", D.string),
  username: D.field("username", D.string),
  model: D.field("model", D.string),
  fillNewPieces: D.field("fillNewPieces", D.bool),
});
