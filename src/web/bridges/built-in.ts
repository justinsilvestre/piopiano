import { unpackMxl } from "#web/bridges/files.ts";
import type { Bridge, Emit, Outgoing, ScoreSource } from "#web/protocol.ts";

/** Where the built-in pieces and their manifest are served, relative to the app. */
const BUILT_IN_PATH = `${import.meta.env.BASE_URL}built-in/`;

type Fetch = (url: string) => Promise<Response>;

/**
 * Lists the built-in pieces from their manifest, with their collections and the grades shipped for them,
 * and reads the built-in pieces' exercise index and a built-in piece's file when the app asks for them.
 * Files are fetched one at a time and never kept, so that the built-in pieces are not all held in memory.
 */
export function createBuiltInBridge(
  emit: Emit,
  fetchFile: Fetch = (url) => fetch(url),
): Bridge {
  return {
    async handle(message: Outgoing) {
      switch (message.tag) {
        case "builtIn/list":
          await list(emit, fetchFile);
          return true;
        case "builtIn/readIndex":
          await readIndex(emit, fetchFile);
          return true;
        case "builtIn/load":
          await load(message, emit, fetchFile);
          return true;
        default:
          return false;
      }
    },
  };
}

/** Returns the MusicXML of a score, fetching and decompressing a built-in piece's file. */
export async function readScore(
  source: ScoreSource,
  fetchFile: Fetch = (url) => fetch(url),
): Promise<string> {
  if (source.kind === "text") return source.musicXml;
  const response = await fetchOk(BUILT_IN_PATH + source.file, fetchFile);
  return source.file.toLowerCase().endsWith(".mxl")
    ? unpackMxl(new Uint8Array(await response.arrayBuffer()))
    : response.text();
}

async function list(emit: Emit, fetchFile: Fetch) {
  try {
    const [manifest, collections, grades] = await Promise.all([
      fetchOk(`${BUILT_IN_PATH}manifest.json`, fetchFile),
      fetchOk(`${BUILT_IN_PATH}collections.json`, fetchFile),
      readShippedGrades(fetchFile),
    ]);
    emit({
      tag: "builtIn/listed",
      entries: await manifest.json(),
      collections: await collections.json(),
      grades,
    });
  } catch (error) {
    emit({ tag: "builtIn/listFailed", reason: describeError(error) });
  }
}

/** Reads the shipped grades, or null if they cannot be read, so that the pieces are analysed on the device instead. */
async function readShippedGrades(fetchFile: Fetch): Promise<unknown> {
  try {
    const response = await fetchOk(
      `${BUILT_IN_PATH}piece-grades.json`,
      fetchFile,
    );
    return await response.json();
  } catch (error) {
    console.warn("The built-in pieces' grades could not be read:", error);
    return null;
  }
}

async function readIndex(emit: Emit, fetchFile: Fetch) {
  try {
    const response = await fetchOk(
      `${BUILT_IN_PATH}exercise-index.json`,
      fetchFile,
    );
    emit({ tag: "builtIn/indexRead", index: await response.json() });
  } catch (error) {
    emit({ tag: "builtIn/indexFailed", reason: describeError(error) });
  }
}

async function load(
  request: Extract<Outgoing, { tag: "builtIn/load" }>,
  emit: Emit,
  fetchFile: Fetch,
) {
  try {
    const musicXml = await readScore(
      { kind: "builtIn", file: request.file },
      fetchFile,
    );
    emit({ tag: "builtIn/loaded", pieceId: request.pieceId, musicXml });
  } catch (error) {
    emit({
      tag: "builtIn/loadFailed",
      pieceId: request.pieceId,
      reason: describeError(error),
    });
  }
}

async function fetchOk(url: string, fetchFile: Fetch): Promise<Response> {
  const response = await fetchFile(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
