import { readScore } from "#web/bridges/built-in.ts";
import { buildExcerpt } from "#web/excerpt.ts";
import type { Bridge, Emit, Outgoing } from "#web/protocol.ts";

type Request = Extract<Outgoing, { tag: "excerpt/build" }>;

/** Builds the MusicXML of sight-reading excerpts and answers with the document or the reason it could not be built. */
export function createExcerptBridge(emit: Emit): Bridge {
  return {
    handle(message: Outgoing) {
      if (message.tag !== "excerpt/build") return false;
      void answer(message, emit);
      return true;
    },
  };
}

async function answer(request: Request, emit: Emit) {
  try {
    const musicXml = buildExcerpt(await readScore(request.score), request);
    emit({ tag: "excerpt/built", requestId: request.requestId, musicXml });
  } catch (error) {
    emit({
      tag: "excerpt/failed",
      requestId: request.requestId,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}
