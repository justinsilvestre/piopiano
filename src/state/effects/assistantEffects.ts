/** Talking to the user's language model server. */
import type { Json } from "#core/json.ts";
import type { Prompt } from "#state/assistant/prompt.ts";
import * as Prompts from "#state/assistant/prompt.ts";
import type { Connection } from "#state/assistant/status.ts";
import type { Assistant } from "#state/settings/assistant.ts";

export type AssistantEffects = {
  /** Checks the connection to the server by listing its models. */
  listAssistantModels(server: AssistantServer): Promise<Connection>;
  /** Sends a chat request and gives the text of the reply. */
  askAssistant(chat: ChatRequest): Promise<string>;
};

/** The user's language model server, with the credentials it asks for, if any. */
export type AssistantServer = Readonly<{
  url: string;
  username: string;
  password: string;
}>;

/** A chat with the assistant: the messages to send, the JSON schema the reply must follow, and the model's options. */
export type ChatRequest = Readonly<{
  server: AssistantServer;
  model: string;
  messages: readonly Readonly<{ role: "system" | "user"; content: string }>[];
  format: Json;
  options: Json;
}>;

export type AssistantEffect =
  | Readonly<{ type: "listAssistantModels"; server: AssistantServer }>
  | Readonly<{ type: "askAssistant"; requestId: string; chat: ChatRequest }>;

/** Checks the connection to the assistant's server by listing its models. */
export const listAssistantModels = (assistant: Assistant, password: string) =>
  ({
    type: "listAssistantModels",
    server: serverOf(assistant, password),
  }) as const satisfies AssistantEffect;

/** Sends a prompt to the assistant. The reply comes back with the same request id. */
export const askAssistant = (
  assistant: Assistant,
  password: string,
  requestId: string,
  prompt: Prompt,
) =>
  ({
    type: "askAssistant",
    requestId,
    chat: {
      server: serverOf(assistant, password),
      model: assistant.model,
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.user },
      ],
      format: Prompts.schema,
      options: { temperature: 0.1 },
    },
  }) as const satisfies AssistantEffect;

function serverOf(assistant: Assistant, password: string): AssistantServer {
  return {
    url: assistant.serverUrl.trim(),
    username: assistant.username,
    password,
  };
}
