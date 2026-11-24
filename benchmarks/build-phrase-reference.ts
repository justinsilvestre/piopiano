/**
 * Builds the local reference set for testing section suggestions against expert phrase annotations.
 *
 * Usage: node benchmarks/build-phrase-reference.ts <corpus folder>...
 *
 * Each corpus folder is a clone of a DCML corpus, such as https://github.com/DCMLab/schumann_kinderszenen,
 * with `MS3`, `measures`, and `harmonies` folders. Each annotated piece is converted to MusicXML with MuseScore
 * (set `MSCORE` to its command if it is not in the usual macOS location) and written with its phrase starts to
 * `benchmarks/reference-scores/phrases/<corpus>--<piece>/`. The corpora's licence does not allow them in the repository.
 */
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { parseTable, phraseStarts } from "./references/phrase-starts.ts";

const run = promisify(execFile);
const mscore =
  process.env.MSCORE ?? "/Applications/MuseScore 4.app/Contents/MacOS/mscore";
const output = path.join(import.meta.dirname, "reference-scores", "phrases");
const concurrency = 4;

type Piece = { corpus: string; name: string; folder: string };

function piecesIn(corpusFolder: string): Piece[] {
  const corpus = path.basename(path.resolve(corpusFolder));
  return fs
    .readdirSync(path.join(corpusFolder, "harmonies"))
    .filter((file) => file.endsWith(".harmonies.tsv"))
    .map((file) => ({
      corpus,
      name: file.replace(".harmonies.tsv", ""),
      folder: corpusFolder,
    }));
}

function table(piece: Piece, kind: string) {
  const file = path.join(piece.folder, kind, `${piece.name}.${kind}.tsv`);
  return parseTable(fs.readFileSync(file, "utf8"));
}

async function build(piece: Piece) {
  const target = path.join(output, `${piece.corpus}--${piece.name}`);
  fs.mkdirSync(target, { recursive: true });
  const measures = table(piece, "measures");
  const reference = {
    measureCount: measures.length,
    phraseStarts: phraseStarts(measures, table(piece, "harmonies")),
  };
  fs.writeFileSync(
    path.join(target, "phrases.json"),
    `${JSON.stringify(reference)}\n`,
  );
  const score = path.join(target, "score.musicxml");
  if (!fs.existsSync(score)) {
    const source = path.join(piece.folder, "MS3", `${piece.name}.mscx`);
    await run(mscore, ["-o", score, source]);
  }
  console.log(`${piece.corpus} ${piece.name}`);
}

const pieces = process.argv.slice(2).flatMap(piecesIn);
for (let start = 0; start < pieces.length; start += concurrency)
  await Promise.all(pieces.slice(start, start + concurrency).map(build));
console.log(`${pieces.length} pieces in ${output}`);
