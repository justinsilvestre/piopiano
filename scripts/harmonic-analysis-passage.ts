/**
 * Prepares a passage of a reference piece for the analysis screen, for looking at a place in development.
 *
 * Usage: node scripts/harmonic-analysis-passage.ts <Corpus folder> <piece> [--until <measure>] [--tavern <folder>] [--beethoven <folder>]
 * The piece is named as in `benchmarks/references/reference-set.ts`, such as "Mozart K545/1" or "Beethoven WoO_64 theme". The passage runs from its first measure
 * to the given one in the experts' numbering, or as far as the benchmark analyses the piece. It is written to `.cache/analysis-passages/<name>.json`,
 * which the development server serves, and the script prints the address that opens it.
 */
import fs from "node:fs";
import path from "node:path";
import { preparedPassageOf } from "../benchmarks/references/prepared-passage.ts";
import {
  extractionNameOf,
  pathsOf,
  piecesOf,
  REFERENCE_PIANO_PARTS,
  type ReferencePiece,
} from "../benchmarks/references/reference-set.ts";
import {
  PASSAGES_FOLDER,
  passageNameOf,
} from "../benchmarks/references/screen-passage.ts";
import { themeEndOf } from "../benchmarks/references/theme-end.ts";
import { extractedMeasures, extractedSteps } from "./extracted-score.ts";
import { buildExtractionBundle } from "./extraction-bundle.ts";
import { openExtractionCache } from "./extraction-cache.ts";
import { withScratch } from "./headless-app.ts";
import { readMusicXmlFile } from "./music-xml-file.ts";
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
    musicXml: readMusicXmlFile(paths.score),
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

/** The score's steps and measures as the app extracts them, kept where the benchmark keeps its own. */
async function extractionOf(piece: ReferencePiece, file: string) {
  const text = await withScratch(async (scratch) => {
    const cache = openExtractionCache(
      EXTRACTED,
      await buildExtractionBundle(scratch),
      REFERENCE_PIANO_PARTS,
    );
    return cache
      .extracted(extractionNameOf(piece), file, hashFile(file))
      .finally(cache.stop);
  });
  const { steps, measures } = JSON.parse(text);
  return {
    steps: extractedSteps().parse(steps),
    measures: extractedMeasures().parse(measures),
  };
}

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
