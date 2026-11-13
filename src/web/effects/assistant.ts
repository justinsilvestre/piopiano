import type { Connection } from "#state/assistant/status.ts";
import type {
  AssistantEffects,
  AssistantServer,
  ChatRequest,
} from "#state/effects/assistantEffects.ts";

/** How many times a chat request is sent before it is reported as failed. */
const TRIES = 3;
const TIMEOUT_MS = 3 * 60 * 1000;

/** Raised when the server refuses the username or password, which no retry will change. */
class PasswordRefused extends Error {}

/**
 * Talks to the user's language model server over Ollama's HTTP API. It knows nothing about music: the app gives it the
 * messages to send and the JSON schema the reply must follow.
 */
export function createAssistantEffects(
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
): AssistantEffects {
  return {
    listAssistantModels: (server) => checkConnection(server, fetchImpl),
    askAssistant: (request) => chat(request, fetchImpl),
  };
}

/** Lists the server's models, telling apart a server that cannot be reached from one that refuses the password. */
export async function checkConnection(
  server: AssistantServer,
  fetchImpl: typeof fetch,
): Promise<Connection> {
  try {
    const response = await send(
      server,
      "/api/tags",
      { method: "GET" },
      fetchImpl,
    );
    const body = (await response.json()) as { models?: { name?: string }[] };
    const models = (body.models ?? []).flatMap((model) => model.name ?? []);
    return { kind: "Reachable", value: models };
  } catch (error) {
    return error instanceof PasswordRefused
      ? { kind: "PasswordRefused" }
      : { kind: "Unreachable", value: describeError(error) };
  }
}

/**
 * Sends a chat request, trying again when the stream breaks off, and assembles the streamed reply.
 * It rejects with the reason of the last try when every try fails.
 */
export async function chat(
  request: ChatRequest,
  fetchImpl: typeof fetch,
  timeoutMs = TIMEOUT_MS,
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 0; attempt < TRIES; attempt++) {
    try {
      return await chatOnce(request, fetchImpl, timeoutMs);
    } catch (error) {
      lastError = error;
      if (error instanceof PasswordRefused) break;
    }
  }
  throw lastError;
}

async function chatOnce(
  request: ChatRequest,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<string> {
  const body = JSON.stringify({
    model: request.model,
    messages: request.messages,
    format: request.format,
    options: request.options,
    stream: true,
  });
  const response = await send(
    request.server,
    "/api/chat",
    { method: "POST", body, signal: AbortSignal.timeout(timeoutMs) },
    fetchImpl,
  );
  if (!response.body) throw new Error("the server sent an empty reply");
  return readStream(response.body);
}

/**
 * Reads Ollama's streamed reply, one JSON object per line, and joins the parts of the message. A stream that ends
 * before the server marks it done has broken off.
 */
export async function readStream(
  body: ReadableStream<Uint8Array>,
): Promise<string> {
  const decoder = new TextDecoder();
  const reader = body.getReader();
  let pending = "";
  let content = "";
  for (;;) {
    const { done, value } = await reader.read();
    pending += decoder.decode(value, { stream: !done });
    const lines = pending.split("\n");
    pending = done ? "" : (lines.pop() ?? "");
    for (const line of lines.filter((text) => text.trim())) {
      const part = JSON.parse(line) as {
        message?: { content?: string };
        done?: boolean;
        error?: string;
      };
      if (part.error) throw new Error(part.error);
      content += part.message?.content ?? "";
      if (part.done) return content;
    }
    if (done) throw new Error("the reply broke off");
  }
}

async function send(
  server: AssistantServer,
  path: string,
  init: RequestInit,
  fetchImpl: typeof fetch,
): Promise<Response> {
  const response = await fetchImpl(`${server.url.replace(/\/+$/, "")}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...authorization(server) },
  });
  if (response.status === 401 || response.status === 403)
    throw new PasswordRefused("the server refused the username or password");
  if (!response.ok)
    throw new Error(`the server answered with status ${response.status}`);
  return response;
}

/** Browsers refuse addresses with credentials in them, so these go in a header instead. */
export function authorization(server: AssistantServer): Record<string, string> {
  if (!server.username && !server.password) return {};
  const bytes = new TextEncoder().encode(
    `${server.username}:${server.password}`,
  );
  return {
    Authorization: `Basic ${btoa(String.fromCharCode(...bytes))}`,
  };
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
