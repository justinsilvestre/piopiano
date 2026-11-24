/**
 * Measures the keys and suggested sections the app works out against local reference scores whose answers are known.
 *
 * Usage: node benchmarks/run-references.ts
 *
 * Key finding is measured on the scores listed in `key-reference.json`, each at `reference-scores/<folder>/score.mxl`.
 * Section suggestions are measured on the phrase reference set that `build-phrase-reference.ts` writes to
 * `reference-scores/phrases/`. Missing scores are left out. The script fails if a measure falls short of the
 * soundness criteria, and writes each piece's results to `test-results/reference-benchmarks.json`.
 *
 * The scores are read by the app's own extraction under jsdom, and analysed on worker threads that run the
 * app's own modules. Each score's extracted steps are cached next to it, and read again only when the score or the
 * extraction code changes.
 */
import fs from "node:fs";
import path from "node:path";
import { buildExtractionBundle } from "../scripts/extraction-bundle.ts";
import { openExtractionCache } from "../scripts/extraction-cache.ts";
import { startAppThreads, withScratch } from "../scripts/headless-app.ts";
import { hashFile } from "../scripts/stamped-files.ts";
import keyReferences from "./key-reference.json" with { type: "json" };
import {
  keyShares,
  precision,
  recall,
} from "./references/reference-scoring.ts";
import { REFERENCE_PIANO_PARTS } from "./references/reference-set.ts";

const scoresFolder = path.join(import.meta.dirname, "reference-scores");
const phrasesFolder = path.join(scoresFolder, "phrases");
const cacheFolder = path.join(scoresFolder, ".extracted");
const resultsFile = path.join(
  import.meta.dirname,
  "..",
  "test-results",
  "reference-benchmarks.json",
);

/** The thresholds the soundness criteria set. */
const minimumKeysRight = 0.95;
const maximumKeysWrong = 0.02;
const minimumExactPrecision = 0.5;
const minimumNearPrecision = 0.6;

type Findings = { key: string | null; sectionStarts: number[] };
type Piece = { name: string; file: string };

async function main(scratch: string) {
  const extractions = openExtractionCache(
    cacheFolder,
    await buildExtractionBundle(scratch),
    REFERENCE_PIANO_PARTS,
  );
  const workers = startAppThreads<Findings>("reference-thread.ts");
  const analyse = async (piece: Piece) =>
    workers.ask(
      await extractions.extracted(piece.name, piece.file, hashFile(piece.file)),
    );
  const [keys, phrases] = await Promise.all([
    measureKeys(analyse),
    measurePhrases(analyse),
  ]).finally(() => Promise.all([workers.stop(), extractions.stop()]));
  fs.mkdirSync(path.dirname(resultsFile), { recursive: true });
  fs.writeFileSync(resultsFile, JSON.stringify({ keys, phrases }, null, 1));
  const shortfalls = [...reportKeys(keys), ...reportPhrases(phrases)];
  if (shortfalls.length > 0) {
    console.error(
      `\nShort of the soundness criteria:\n${shortfalls.join("\n")}`,
    );
    process.exitCode = 1;
  }
}

async function measureKeys(analyse: (piece: Piece) => Promise<Findings>) {
  const present = keyReferences
    .map(({ folder, key }) => ({
      name: folder,
      file: path.join(scoresFolder, folder, "score.mxl"),
      expected: key,
    }))
    .filter((piece) => fs.existsSync(piece.file));
  return Promise.all(
    present.map(async (piece) => ({
      ...piece,
      found: (await analyse(piece)).key,
    })),
  );
}

async function measurePhrases(analyse: (piece: Piece) => Promise<Findings>) {
  const names = fs.existsSync(phrasesFolder)
    ? fs
        .readdirSync(phrasesFolder)
        .filter((name) =>
          ["phrases.json", "score.musicxml"].every((file) =>
            fs.existsSync(path.join(phrasesFolder, name, file)),
          ),
        )
    : [];
  return Promise.all(
    names.map(async (name) => {
      const reference: { measureCount: number; phraseStarts: number[] } =
        JSON.parse(
          fs.readFileSync(
            path.join(phrasesFolder, name, "phrases.json"),
            "utf8",
          ),
        );
      const file = path.join(phrasesFolder, name, "score.musicxml");
      const { sectionStarts } = await analyse({ name, file });
      // The phrase references leave out the first measure, where every piece begins.
      const starts = sectionStarts.filter((start) => start > 0);
      return { name, ...reference, starts };
    }),
  );
}

function reportKeys(results: Awaited<ReturnType<typeof measureKeys>>) {
  if (results.length === 0) {
    console.log("Keys: no reference scores present.");
    return [];
  }
  const shares = keyShares(results);
  console.log(
    `Keys, ${results.length} pieces: ${percent(shares.right)} right, ${percent(shares.wrong)} wrong, ${percent(shares.none)} none`,
  );
  for (const result of results.filter((r) => r.found !== r.expected))
    console.log(
      `  ${result.name}: ${result.found ?? "no key"}, expected ${result.expected}`,
    );
  return [
    ...(shares.right < minimumKeysRight
      ? [`keys right ${percent(shares.right)} < ${percent(minimumKeysRight)}`]
      : []),
    ...(shares.wrong > maximumKeysWrong
      ? [`keys wrong ${percent(shares.wrong)} > ${percent(maximumKeysWrong)}`]
      : []),
  ];
}

function reportPhrases(results: Awaited<ReturnType<typeof measurePhrases>>) {
  if (results.length === 0) {
    console.log("Phrases: no reference scores present.");
    return [];
  }
  const exact = precision(results, 0);
  const near = precision(results, 1);
  const startCount = results.reduce((sum, r) => sum + r.starts.length, 0);
  console.log(
    [
      `Phrases, ${results.length} pieces, ${startCount} suggested starts`,
      `  exact: ${percent(exact)} precise, ${percent(recall(results, 0))} of phrase starts found`,
      `  within one measure: ${percent(near)} precise, ${percent(recall(results, 1))} found`,
    ].join("\n"),
  );
  return [
    ...(exact < minimumExactPrecision
      ? [
          `exact precision ${percent(exact)} < ${percent(minimumExactPrecision)}`,
        ]
      : []),
    ...(near < minimumNearPrecision
      ? [
          `precision within one measure ${percent(near)} < ${percent(minimumNearPrecision)}`,
        ]
      : []),
  ];
}

function percent(share: number) {
  return `${(share * 100).toFixed(1)}%`;
}

await withScratch(main);
