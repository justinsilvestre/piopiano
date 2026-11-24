/**
 * Converts DCML's MuseScore scores of the Beethoven sonata movements in the reference set to MusicXML, with MuseScore 4.
 *
 * Usage: node benchmarks/convert-beethoven-scores.ts <corpus folder> <DCML MS3 folder> [--out folder] [--musescore path]
 *
 * The corpus folder is the When in Rome `Corpus` folder, whose `remote.json` beside each movement's analyses names its sonata and movement.
 * The DCML folder holds the `.mscx` files of DCML's `beethoven_piano_sonatas`, named `<sonata>-<movement>.mscx`.
 * Each score is written to `<folder>/score.mxl` under the output folder, `.cache/beethoven-scores` unless given, and a score already there is kept.
 * MuseScore is started once for all the scores still to convert. `manifest.tsv` in the output folder names each score's source file and its hash.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { hashFile } from "../scripts/stamped-files.ts";
import {
  type ConversionRow,
  manifestOf,
  rowsOfManifest,
  sourceNameOf,
} from "./references/beethoven-conversion.ts";
import { piecesOf } from "./references/reference-set.ts";

const MUSESCORE = "/Applications/MuseScore 4.app/Contents/MacOS/mscore";

type Options = ReturnType<typeof optionsOf>;
type Planned = Readonly<{ piece: string; source: string; score: string }>;

function main(options: Options) {
  const planned = plan(options);
  const manifestFile = path.join(options.out, "manifest.tsv");
  const kept = fs.existsSync(manifestFile)
    ? rowsOfManifest(fs.readFileSync(manifestFile, "utf8"))
    : [];
  const toConvert = planned.filter(
    (each) => fs.existsSync(each.source) && !fs.existsSync(each.score),
  );
  const seconds = convert(toConvert, options.musescore);
  const converter =
    toConvert.length === 0 ? undefined : converterOf(options.musescore);
  const converted = new Set(toConvert.map((each) => each.piece));
  const rows = planned.map((each) =>
    rowOf(each, converted.has(each.piece) ? converter : undefined, kept),
  );
  fs.mkdirSync(options.out, { recursive: true });
  fs.writeFileSync(manifestFile, manifestOf(rows));
  for (const row of rows.filter((each) => each.scoreHash === ""))
    console.log(`${row.piece}: ${row.remarks}`);
  console.log(
    `Converted ${toConvert.length} scores in ${seconds.toFixed(0)} s; ${rows.filter((each) => each.scoreHash !== "").length} of ${rows.length} are in ${options.out}.`,
  );
}

function optionsOf(args: readonly string[]) {
  const flagValue = (flag: string) => {
    const at = args.indexOf(flag);
    return at < 0 ? undefined : args[at + 1];
  };
  const [corpus, dcml] = args.filter(
    (arg, index) => !arg.startsWith("--") && !args[index - 1]?.startsWith("--"),
  );
  if (corpus === undefined || dcml === undefined)
    throw new Error(
      "Give the When in Rome Corpus folder and DCML's MS3 folder.",
    );
  return {
    corpus,
    dcml,
    out:
      flagValue("--out") ??
      path.join(import.meta.dirname, "..", ".cache", "beethoven-scores"),
    musescore: flagValue("--musescore") ?? MUSESCORE,
  };
}

/** Each Beethoven movement of the set, with its DCML score and where its converted score goes. */
function plan(options: Options): Planned[] {
  return piecesOf("held-out")
    .filter((piece) => piece.score.root === "Beethoven")
    .map((piece) => {
      const remote = path.join(options.corpus, piece.folder, "remote.json");
      return {
        piece: piece.folder,
        source: path.join(
          options.dcml,
          sourceNameOf(fs.readFileSync(remote, "utf8")),
        ),
        score: path.join(options.out, piece.folder, piece.score.file),
      };
    });
}

/** Converts the scores with one start of MuseScore, from a job file, and answers how many seconds it took. */
function convert(planned: readonly Planned[], musescore: string): number {
  if (planned.length === 0) return 0;
  for (const each of planned)
    fs.mkdirSync(path.dirname(each.score), { recursive: true });
  const job = path.join(os.tmpdir(), `beethoven-scores-${process.pid}.json`);
  fs.writeFileSync(
    job,
    JSON.stringify(
      planned.map(({ source, score }) => ({ in: source, out: score })),
    ),
  );
  const started = performance.now();
  try {
    execFileSync(musescore, ["-j", job], { stdio: "ignore" });
  } catch (error) {
    console.log(`MuseScore stopped with an error: ${String(error)}`);
  } finally {
    fs.rmSync(job, { force: true });
  }
  return (performance.now() - started) / 1000;
}

/** MuseScore's name and version, as it reports them. */
function converterOf(musescore: string): string {
  const output = execFileSync(musescore, ["--long-version"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const version = /Version (\S+?);/.exec(output)?.[1] ?? "version unknown";
  return `MuseScore ${version}`;
}

/** The manifest's row for a movement: as converted now with `converter`, as the old manifest has it, or as found. */
function rowOf(
  each: Planned,
  converter: string | undefined,
  kept: readonly ConversionRow[],
): ConversionRow {
  const hasSource = fs.existsSync(each.source);
  const hasScore = fs.existsSync(each.score);
  const scoreHash = hasScore ? hashFile(each.score) : "";
  const old = kept.find((row) => row.piece === each.piece);
  if (converter === undefined && old?.scoreHash === scoreHash && hasScore)
    return old;
  return {
    piece: each.piece,
    sourceFile: path.basename(each.source),
    sourceHash: hasSource ? hashFile(each.source) : "",
    converter: converter ?? "not known",
    scoreHash,
    remarks: !hasSource
      ? "no source score"
      : hasScore
        ? "converted"
        : "the conversion failed",
  };
}

main(optionsOf(process.argv.slice(2)));
