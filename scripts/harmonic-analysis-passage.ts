/**
 * Prepares a passage of a reference piece for the analysis screen, for looking at a place in development.
 *
 * Usage: node scripts/harmonic-analysis-passage.ts <Corpus folder> <piece> [--until <measure>] [--tavern <folder>] [--beethoven <folder>]
 * The piece is named as in `benchmarks/reference-set.ts`, such as "Mozart K545/1" or "Beethoven WoO_64 theme". The passage runs from its first measure
 * to the given one in the experts' numbering, or as far as the benchmark analyses the piece. It is written to `.cache/analysis-passages/<name>.json`,
 * which the development server serves, and the script prints the address that opens it.
 */
import fs from "node:fs";
import path from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { preparedPassageOf } from "../benchmarks/prepared-passage.ts";
import {
  pathsOf,
  piecesOf,
  type ReferencePiece,
} from "../benchmarks/reference-set.ts";
import {
  PASSAGES_FOLDER,
  passageNameOf,
} from "../benchmarks/screen-passage.ts";
import { themeEndOf } from "../benchmarks/theme-end.ts";
import { extractedMeasures, extractedSteps } from "./extracted-score.ts";
import { buildExtractionBundle } from "./extraction-bundle.ts";
import { openExtractionCache } from "./extraction-cache.ts";
import { withScratch } from "./headless-app.ts";
import { hashFile } from "./stamped-files.ts";

const ROOT = path.join(import.meta.dirname, "..");
const EXTRACTED = path.join(
  ROOT,
  "benchmarks",
  "reference-scores",
  ".extracted",
);

async function main(args: readonly string[]): Promise<void> {
  const [corpus, pieceName] = args.filter(
    (each, index) => !isFlagOrValue(args, index, each),
  );
  if (corpus === undefined || pieceName === undefined)
    throw new Error(
      "Give the When in Rome Corpus folder and the piece's name.",
    );
  const piece = pieceNamed(pieceName);
  const until = flagValue(args, "--until");
  const paths = pathsOf(piece, {
    Corpus: corpus,
    Tavern:
      flagValue(args, "--tavern") ?? path.join(ROOT, ".cache", "tavern-scores"),
    Beethoven:
      flagValue(args, "--beethoven") ??
      path.join(ROOT, ".cache", "beethoven-scores"),
    Local: path.join(ROOT, "benchmarks", "reference-scores"),
  });
  const experts = piece.analyses.experts.map((each, index) => ({
    name: each.name,
    text: fs.readFileSync(paths.analyses[index] ?? "", "utf8"),
  }));
  const last =
    until === undefined
      ? piece.ends === "Theme"
        ? themeEndOf(experts[0]?.text ?? "")
        : undefined
      : Number(until);
  const name = passageNameOf(
    piece.name,
    until === undefined ? undefined : Number(until),
  );
  const prepared = preparedPassageOf({
    name,
    title: piece.name,
    musicXml: musicXmlOf(paths.score),
    score: await extractionOf(piece, paths.score),
    experts,
    last,
  });
  fs.mkdirSync(PASSAGES_FOLDER, { recursive: true });
  fs.writeFileSync(
    path.join(PASSAGES_FOLDER, `${name}.json`),
    JSON.stringify(prepared),
  );
  console.log(
    `${piece.name}: ${prepared.steps.length} events, ${prepared.excerpt.toLowerCase()}.\nOpen /analysis?passage=${encodeURIComponent(name)} on the development server.`,
  );
}

function pieceNamed(name: string): ReferencePiece {
  const found = piecesOf("full").find(
    (each) => each.name.toLowerCase() === name.toLowerCase(),
  );
  if (found === undefined)
    throw new Error(`No piece of the reference set is named "${name}".`);
  return found;
}

/** The score's MusicXML, taken out of a compressed .mxl archive by the root file its container names. */
function musicXmlOf(file: string): string {
  if (!file.toLowerCase().endsWith(".mxl"))
    return fs.readFileSync(file, "utf8");
  const entries = unzipSync(new Uint8Array(fs.readFileSync(file)));
  const container = entries["META-INF/container.xml"];
  const root =
    container && /full-path="([^"]+)"/.exec(strFromU8(container))?.[1];
  const score = entries[root ?? ""];
  if (score === undefined) throw new Error(`No score found in ${file}.`);
  return strFromU8(score);
}

/** The score's steps and measures as the app extracts them, kept where the benchmark keeps its own. */
async function extractionOf(piece: ReferencePiece, file: string) {
  const text = await withScratch(async (scratch) => {
    const cache = openExtractionCache(
      EXTRACTED,
      await buildExtractionBundle(scratch),
    );
    return cache
      .extracted(cacheNameOf(piece), file, hashFile(file))
      .finally(cache.stop);
  });
  const { steps, measures } = JSON.parse(text);
  return {
    steps: extractedSteps().parse(steps),
    measures: extractedMeasures().parse(measures),
  };
}

/** The name the benchmark keeps the piece's extraction under. */
const cacheNameOf = (piece: ReferencePiece) =>
  piece.score.root === "Local"
    ? piece.folder
    : `${piece.score.root} ${piece.folder}`.replaceAll(/[^\w.-]+/g, "_");

function flagValue(args: readonly string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index < 0 ? undefined : args[index + 1];
}

function isFlagOrValue(
  args: readonly string[],
  index: number,
  each: string,
): boolean {
  return each.startsWith("--") || (args[index - 1]?.startsWith("--") ?? false);
}

await main(process.argv.slice(2));
