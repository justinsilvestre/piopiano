/**
 * Checks that the benchmark gives the engine every note of the music it analyses: for each piece of the `full` and `held-out` sets,
 * compares the notes written in the score's MusicXML with the notes extracted from it, measure by measure.
 *
 * Usage: node benchmarks/check-score-notes.ts <corpus folder> [--tavern folder] [--beethoven folder] [--scores folder] [--only text]
 *
 * The folders default as in `run-analysis-agreement.ts`, and the extractions are kept where that run keeps them.
 * It prints each piece whose notes differ, with the first measures concerned, and each piece the benchmark leaves out, with the reason.
 * It fails when a note is missing from, or added to, a measure the benchmark analyses. Two differences are printed without failing:
 * a note that the score ties to the one before and the extraction strikes again, and a difference in a measure that is not analysed, such as one after a theme's end.
 */
import fs from "node:fs";
import path from "node:path";
import { name as pitchName } from "#state/ui/note.ts";
import {
  extractedMeasures,
  extractedSteps,
} from "../scripts/extracted-score.ts";
import { buildExtractionBundle } from "../scripts/extraction-bundle.ts";
import { openExtractionCache } from "../scripts/extraction-cache.ts";
import { withScratch } from "../scripts/headless-app.ts";
import { readMusicXmlFile } from "../scripts/music-xml-file.ts";
import { hashFile } from "../scripts/stamped-files.ts";
import { correctedAnalysis } from "./references/analysis-errata.ts";
import { type Planned, plannedPieces } from "./references/planned-pieces.ts";
import {
  extractionNameOf,
  piecesOf,
  REFERENCE_PIANO_PARTS,
  type SetName,
} from "./references/reference-set.ts";
import {
  extractedNotesOf,
  type NoteDifference,
  noteDifferencesOf,
  writtenNotesOf,
} from "./references/score-notes.ts";
import { preparedPiece } from "./runs/piece-agreement.ts";

const root = path.join(import.meta.dirname, "..");
const scoresFolder = path.join(import.meta.dirname, "reference-scores");
const cacheFolder = path.join(scoresFolder, ".extracted");
const SETS: readonly SetName[] = ["full", "held-out"];
/** How many of a piece's differing measures are printed. */
const MEASURES_SHOWN = 5;

/**
 * What the comparison found for a piece: the lines to print, whether notes are missing from or added to a measure the benchmark analyses,
 * and whether such a measure strikes again a note that the score ties to the one before.
 */
type Report = Readonly<{
  lines: readonly string[];
  fails: boolean;
  restrikes: boolean;
}>;

async function main(args: readonly string[]) {
  const { runnable, leftOut } = plan(args);
  const extractions = await extractAll(runnable);
  const reports = runnable.map((each, index) =>
    reportOf(each, extractions[index] ?? ""),
  );
  for (const { name, reason } of leftOut)
    console.log(`${name}: left out of the benchmark, ${reason}`);
  for (const { lines } of reports) for (const line of lines) console.log(line);
  const failed = reports.filter((each) => each.fails).length;
  const restriking = reports.filter((each) => each.restrikes).length;
  console.log(
    `${runnable.length} pieces compared: ${failed} with notes missing or added in the measures analysed, ${restriking} that strike a tied note again there. ${leftOut.length} pieces left out.`,
  );
  if (failed > 0) process.exitCode = 1;
}

/** The pieces of both sets that `--only` keeps: those the benchmark can measure, and the rest with why not. */
function plan(args: readonly string[]) {
  const flagValue = (flag: string) => {
    const at = args.indexOf(flag);
    return at < 0 ? undefined : args[at + 1];
  };
  const corpus = args.find(
    (arg, index) => !arg.startsWith("--") && !args[index - 1]?.startsWith("--"),
  );
  if (corpus === undefined)
    throw new Error("Give the When in Rome Corpus folder as the argument.");
  const only = flagValue("--only") ?? "";
  return plannedPieces(
    SETS.flatMap(piecesOf).filter((piece) => piece.name.includes(only)),
    {
      Corpus: corpus,
      Tavern:
        flagValue("--tavern") ?? path.join(root, ".cache", "tavern-scores"),
      Beethoven:
        flagValue("--beethoven") ??
        path.join(root, ".cache", "beethoven-scores"),
      Local: flagValue("--scores") ?? scoresFolder,
    },
  );
}

async function extractAll(planned: readonly Planned[]): Promise<string[]> {
  return withScratch(async (scratch) => {
    const cache = openExtractionCache(
      cacheFolder,
      await buildExtractionBundle(scratch),
      REFERENCE_PIANO_PARTS,
    );
    return Promise.all(
      planned.map(({ piece, paths }) =>
        cache.extracted(
          extractionNameOf(piece),
          paths.score,
          hashFile(paths.score),
        ),
      ),
    ).finally(cache.stop);
  });
}

function reportOf(planned: Planned, extraction: string): Report {
  const { steps, measures } = JSON.parse(extraction);
  const score = {
    steps: extractedSteps().parse(steps),
    measures: extractedMeasures().parse(measures),
  };
  const analysed = analysedMeasuresOf(planned, score);
  const differences = noteDifferencesOf(
    writtenNotesOf(readMusicXmlFile(planned.paths.score)),
    extractedNotesOf(score.steps, score.measures.length),
  );
  const inside = differences.filter((each) => analysed.has(each.measureIndex));
  const wrong = inside.filter(
    (each) => each.missing.length + each.added.length > 0,
  );
  const placeOf = ({ measureIndex }: NoteDifference) =>
    `measure ${score.measures[measureIndex]?.number ?? "?"} (position ${measureIndex + 1})`;
  return {
    fails: wrong.length > 0,
    restrikes: inside.length > wrong.length,
    lines: linesOf(
      { name: planned.piece.name, score: planned.paths.score },
      {
        analysed: analysed.size,
        wrong,
        restruck: inside.filter((each) => !wrong.includes(each)),
        outside: differences.filter((each) => !inside.includes(each)),
      },
      placeOf,
    ),
  };
}

/** The positions in the score of the measures the benchmark gives the engine. */
function analysedMeasuresOf(
  { piece, paths }: Planned,
  score: Parameters<typeof preparedPiece>[0]["score"],
): ReadonlySet<number> {
  const experts = piece.analyses.experts.map((each, index) => {
    const file = paths.analyses[index] ?? "";
    return {
      name: each.name,
      text: correctedAnalysis(file, fs.readFileSync(file, "utf8")),
      cadenceTable: undefined,
      marksPhraseEnds: false,
    };
  });
  const { passage } = preparedPiece({
    score,
    experts,
    ends: piece.ends,
    measures: undefined,
  });
  return new Set(passage.steps.map((step) => step.measureIndex));
}

/** A piece's differing measures: those analysed whose notes are wrong, those analysed that only strike a tied note again, and those not analysed. */
type Found = Readonly<{
  analysed: number;
  wrong: readonly NoteDifference[];
  restruck: readonly NoteDifference[];
  outside: readonly NoteDifference[];
}>;

function linesOf(
  { name, score }: Readonly<{ name: string; score: string }>,
  { analysed, wrong, restruck, outside }: Found,
  placeOf: (difference: NoteDifference) => string,
): string[] {
  const pitches = (label: string, midis: readonly number[]) =>
    midis.length === 0 ? [] : [`${label} ${midis.map(pitchName).join(" ")}`];
  const lineOf = (each: NoteDifference) =>
    [
      `  ${placeOf(each)}:`,
      ...pitches("not extracted", each.missing),
      ...pitches("not written", each.added),
      ...pitches("tied in the score and struck again", each.restruck),
    ].join(" ");
  const section = (heading: string, found: readonly NoteDifference[]) =>
    found.length === 0
      ? []
      : [`${name}: ${heading}`, ...found.slice(0, MEASURES_SHOWN).map(lineOf)];
  return [
    ...section(
      `the notes of ${wrong.length} of the ${analysed} measures analysed differ (${score})`,
      wrong,
    ),
    ...section(
      `${restruck.length} of the ${analysed} measures analysed strike again a note that the score ties to the one before`,
      restruck,
    ),
    ...section(
      `the notes of ${outside.length} measures that are not analysed differ`,
      outside.slice(0, 1),
    ),
  ];
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
