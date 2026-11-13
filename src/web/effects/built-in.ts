import type {
  BuiltInEffects,
  BuiltInListing,
} from "#state/effects/builtInEffects.ts";
import type { ScoreSource } from "#state/effects/scoreEffects.ts";
import { unpackMxl } from "#web/effects/files.ts";

/** Where the built-in pieces and their manifest are served, relative to the app. */
const BUILT_IN_PATH = `${import.meta.env.BASE_URL}built-in/`;

type Fetch = (url: string) => Promise<Response>;

/**
 * Lists the built-in pieces from their manifest, with their collections and the grades shipped for them,
 * and reads the built-in pieces' exercise index and a built-in piece's file when the app asks for them.
 * Files are fetched one at a time and never kept, so that the built-in pieces are not all held in memory.
 */
export function createBuiltInEffects(
  fetchFile: Fetch = (url) => fetch(url),
): BuiltInEffects {
  return {
    listBuiltIns: () => list(fetchFile),
    readBuiltInIndex: async () =>
      (await fetchOk(`${BUILT_IN_PATH}exercise-index.json`, fetchFile)).json(),
    loadBuiltIn: (file) => readScore({ kind: "BuiltInFile", file }, fetchFile),
  };
}

/** Returns the MusicXML of a score, fetching and decompressing a built-in piece's file. */
export async function readScore(
  source: ScoreSource,
  fetchFile: Fetch = (url) => fetch(url),
): Promise<string> {
  if (source.kind === "Text") return source.musicXml;
  const response = await fetchOk(BUILT_IN_PATH + source.file, fetchFile);
  return source.file.toLowerCase().endsWith(".mxl")
    ? unpackMxl(new Uint8Array(await response.arrayBuffer()))
    : response.text();
}

async function list(fetchFile: Fetch): Promise<BuiltInListing> {
  const [manifest, collections, grades] = await Promise.all([
    fetchOk(`${BUILT_IN_PATH}manifest.json`, fetchFile),
    fetchOk(`${BUILT_IN_PATH}collections.json`, fetchFile),
    readShippedGrades(fetchFile),
  ]);
  return {
    entries: await manifest.json(),
    collections: await collections.json(),
    grades,
  };
}

/** Reads the shipped grades, or nothing if they cannot be read, so that the pieces are analysed on the device instead. */
async function readShippedGrades(fetchFile: Fetch): Promise<unknown> {
  try {
    const response = await fetchOk(
      `${BUILT_IN_PATH}piece-grades.json`,
      fetchFile,
    );
    return await response.json();
  } catch (error) {
    console.warn("The built-in pieces' grades could not be read:", error);
    return undefined;
  }
}

async function fetchOk(url: string, fetchFile: Fetch): Promise<Response> {
  const response = await fetchFile(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
}
