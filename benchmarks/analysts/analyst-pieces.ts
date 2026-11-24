/** Reads one piece of the corpus: its analyses, where each comes from, and the comparison of every independent pair. */
import fs from "node:fs";
import path from "node:path";
import { correctedAnalysis } from "../references/analysis-errata.ts";
import {
  dependenceOf,
  type Source,
  sourceOf,
} from "../references/analysis-sources.ts";
import {
  type RomanText,
  readRomanText,
} from "../references/read-roman-text.ts";
import {
  type Timeline,
  timelineOf,
} from "../references/roman-text-timeline.ts";
import { themeEndOf } from "../references/theme-end.ts";
import { type ComparedSpan, comparedSpansOf } from "./analyst-comparison.ts";
import { misalignmentOf } from "./analyst-misalignment.ts";
import { type PairTotals, pairTotalsOf } from "./analyst-totals.ts";

/** Two independent analyses compared, with why they look misaligned, if they do, and what moving one of them would do. */
export type Pair = Readonly<{
  files: readonly [string, string];
  kind: string;
  spans: readonly ComparedSpan[];
  totals: PairTotals;
  misalignment: string | undefined;
  shift: string | undefined;
}>;

export type Piece = Readonly<{
  name: string;
  fileName: string;
  measures: number;
  timeSignature: string;
  themeEnd: number | undefined;
  sources: readonly Source[];
  leftOut: readonly Readonly<{ files: readonly string[]; reason: string }>[];
  pairs: readonly Pair[];
}>;

type Analysis = Readonly<{
  source: Source;
  text: string;
  romanText: RomanText;
  timeline: Timeline;
}>;

const SHIFTS = [-2, -1, 1, 2];

export function readPiece(corpus: string, folder: string): Piece {
  const name = path.relative(corpus, folder);
  const analyses = fs
    .readdirSync(folder)
    .filter((file) => /^analysis(_[A-Z]+)?\.txt$/.test(file))
    .sort()
    .map((file) =>
      analysisOf(
        file,
        correctedAnalysis(
          path.join(folder, file),
          fs.readFileSync(path.join(folder, file), "utf8"),
        ),
      ),
    );
  const { kept, leftOut } = independentOf(analyses);
  const first = analyses[0];
  return {
    name,
    fileName: name.replaceAll(/[/\\]/g, "__").replaceAll(/[^\w.()-]/g, "_"),
    measures: Math.max(0, (first?.timeline.measureStarts.length ?? 1) - 2),
    timeSignature:
      /^Time signature:\s*(.*)$/im.exec(first?.text ?? "")?.[1]?.trim() ?? "",
    themeEnd: first && themeEndOf(first.text),
    sources: analyses.map((each) => each.source),
    leftOut,
    pairs: kept.flatMap((one, index) =>
      kept.slice(index + 1).map((other) => pairOf(one, other)),
    ),
  };
}

/**
 * The analyses that are independent of each other, in order of file name, and the rest with why each is left out.
 * The files named for their corpus, such as `analysis_DT.txt`, are kept before `analysis.txt`, which is often a copy of one of them.
 */
function independentOf(analyses: readonly Analysis[]) {
  const kept: Analysis[] = [];
  const leftOut: { files: readonly string[]; reason: string }[] = [];
  const preferred = [...analyses].sort(
    (one, other) => preferenceOf(one) - preferenceOf(other),
  );
  for (const candidate of preferred) {
    const found = kept
      .map((each) => ({ each, reason: dependenceOf(each, candidate) }))
      .find(({ reason }) => reason !== undefined);
    if (found === undefined) kept.push(candidate);
    else
      leftOut.push({
        files: [candidate.source.file, found.each.source.file],
        reason: found.reason ?? "",
      });
  }
  kept.sort((one, other) => one.source.file.localeCompare(other.source.file));
  return { kept, leftOut };
}

const preferenceOf = (analysis: Analysis) =>
  analysis.source.file === "analysis.txt" ? 1 : 0;

function analysisOf(file: string, text: string): Analysis {
  const romanText = readRomanText(text);
  return {
    source: sourceOf(file, text),
    text,
    romanText,
    timeline: timelineOf(romanText),
  };
}

function pairOf(one: Analysis, other: Analysis): Pair {
  const spans = comparedSpansOf(one.timeline, other.timeline);
  const misalignment = misalignmentOf(spans);
  return {
    files: [one.source.file, other.source.file],
    kind: kindOf(one.source, other.source),
    spans,
    totals: pairTotalsOf(spans),
    misalignment,
    shift: misalignment === undefined ? undefined : shiftOf(one, other),
  };
}

/** Whether moving the second analysis by a few measures makes the roots agree much more, in words, or undefined. */
function shiftOf(one: Analysis, other: Analysis): string | undefined {
  const rootShare = (spans: readonly ComparedSpan[]) => {
    const totals = pairTotalsOf(spans);
    return totals.time === 0 ? 0 : totals.root / totals.time;
  };
  const unmoved = rootShare(comparedSpansOf(one.timeline, other.timeline));
  const [best] = SHIFTS.map((shift) => {
    const labels = other.romanText.labels.map((label) => ({
      ...label,
      measure: label.measure + shift,
    }));
    const moved = timelineOf({ ...other.romanText, labels });
    return { shift, share: rootShare(comparedSpansOf(one.timeline, moved)) };
  }).sort((a, b) => b.share - a.share);
  if (best === undefined || best.share < unmoved + 0.15) return undefined;
  return `; moving ${other.source.file} by ${best.shift} measures, roots agree for ${(best.share * 100).toFixed(0)}% of the time`;
}

/** The pair's sources by corpus, with every analyst of the DT set named as DT. */
function kindOf(one: Source, other: Source): string {
  const corpusOf = (source: Source) =>
    source.origin.startsWith("DT")
      ? "DT"
      : source.origin.startsWith("TAVERN")
        ? "TAVERN"
        : source.origin;
  return [corpusOf(one), corpusOf(other)].sort().join("–");
}
