import { describe, expect, it, vi } from "vitest";
import {
  authorization,
  chat,
  checkConnection,
} from "#web/bridges/assistant.ts";
import type { ChatRequest } from "#web/protocol.ts";

const server = { url: "http://assistant.test/", username: "", password: "" };

const request: ChatRequest = {
  tag: "assistant/chat",
  requestId: "piece-1",
  server,
  model: "small-model",
  messages: [{ role: "user", content: "File name: study.musicxml" }],
  format: { type: "object" },
  options: { temperature: 0.1 },
};

/** A streamed reply, one JSON object per line, split into the given chunks. */
function streamed(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { status: 200 });
}

const completeReply = [
  '{"message":{"content":"{\\"title\\":"},"done":false}\n{"message":{"con',
  'tent":"null}"},"done":false}\n',
  '{"message":{"content":""},"done":true}\n',
];
const brokenReply = ['{"message":{"content":"{\\"tit"},"done":false}\n'];

function fakeFetch(...responses: (Response | Error)[]) {
  const fetchImpl = vi.fn<typeof fetch>();
  for (const response of responses) {
    if (response instanceof Error) fetchImpl.mockRejectedValueOnce(response);
    else fetchImpl.mockResolvedValueOnce(response);
  }
  return fetchImpl;
}

describe("chat", () => {
  it("assembles the streamed message", async () => {
    expect(await chat(request, fakeFetch(streamed(completeReply)))).toEqual({
      tag: "assistant/reply",
      requestId: "piece-1",
      content: '{"title":null}',
    });
  });

  it("asks again when the stream breaks off", async () => {
    const fetchImpl = fakeFetch(streamed(brokenReply), streamed(completeReply));
    expect(await chat(request, fetchImpl)).toMatchObject({
      tag: "assistant/reply",
    });
  });

  it("reports a failure after three broken streams", async () => {
    const fetchImpl = fakeFetch(
      streamed(brokenReply),
      streamed(brokenReply),
      streamed(brokenReply),
      streamed(completeReply),
    );
    expect(await chat(request, fetchImpl)).toEqual({
      tag: "assistant/failed",
      requestId: "piece-1",
      reason: "the reply broke off",
    });
  });

  it("does not ask again when the password is refused", async () => {
    const fetchImpl = fakeFetch(
      new Response("", { status: 401 }),
      streamed(completeReply),
    );
    await chat(request, fetchImpl);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("sends the schema as the format of a streamed reply", async () => {
    const fetchImpl = fakeFetch(streamed(completeReply));
    await chat(request, fetchImpl);
    expect(JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body))).toEqual({
      model: "small-model",
      messages: request.messages,
      format: { type: "object" },
      options: { temperature: 0.1 },
      stream: true,
    });
  });

  it("posts to the chat endpoint without a doubled slash", async () => {
    const fetchImpl = fakeFetch(streamed(completeReply));
    await chat(request, fetchImpl);
    expect(fetchImpl.mock.calls[0]?.[0]).toBe("http://assistant.test/api/chat");
  });
});

describe("checkConnection", () => {
  it("lists the server's models", async () => {
    const fetchImpl = fakeFetch(
      Response.json({ models: [{ name: "small-model" }, { name: "large" }] }),
    );
    expect(await checkConnection(server, fetchImpl)).toEqual({
      tag: "assistant/connection",
      status: "reachable",
      models: ["small-model", "large"],
    });
  });

  it("reports a server that refuses the password", async () => {
    const fetchImpl = fakeFetch(new Response("", { status: 403 }));
    expect(await checkConnection(server, fetchImpl)).toEqual({
      tag: "assistant/connection",
      status: "refused",
    });
  });

  it("reports a server that cannot be reached", async () => {
    const fetchImpl = fakeFetch(new TypeError("Failed to fetch"));
    expect(await checkConnection(server, fetchImpl)).toEqual({
      tag: "assistant/connection",
      status: "unreachable",
      reason: "Failed to fetch",
    });
  });
});

describe("authorization", () => {
  it("sends the username and password as a Basic header", () => {
    expect(
      authorization({ url: "", username: "ana", password: "pässword" }),
    ).toEqual({ Authorization: `Basic ${btoa("ana:pÃ¤ssword")}` });
  });

  it("sends no header without credentials", () => {
    expect(authorization(server)).toEqual({});
  });
});
