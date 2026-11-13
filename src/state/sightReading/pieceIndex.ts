/**
 * What exercise selection needs from the analysis of one piece, worked out once when the analysis is made:
 * the piece's grade and, for each candidate excerpt, the levels it can be fitted to, how, and the patterns it then contains.
 * This is what is stored on the device, and what the built-in pieces' exercise index is made of.
 */

import { sortBy } from "#core/compare.ts";
import * as D from "#core/decode.ts";
import { equals } from "#core/equals.ts";
import type { Json } from "#core/json.ts";
import { filterMap } from "#core/list.ts";
import * as Adapt from "#state/sightReading/adapt.ts";
import * as AdaptationCode from "#state/sightReading/adaptationCode.ts";
import type { Candidate } from "#state/sightReading/analysis.ts";
import * as Analysis from "#state/sightReading/analysis.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import * as Level from "#state/sightReading/level.ts";
import * as PatternSet from "#state/sightReading/patternSet.ts";
import * as PieceGrade from "#state/sightReading/pieceGrade.ts";
import * as RepeatedMelody from "#state/sightReading/repeatedMelody.ts";

export type PieceIndex = Readonly<{
  pieceId: string;
  analyserVersion: number;
  grade: PieceGrade.PieceGrade | undefined;
  excerpts: readonly Excerpt[];
}>;

/**
 * A candidate excerpt that fits at least one level. `tempoBpm` is the tempo written at its start.
 */
export type Excerpt = Readonly<{
  firstMeasure: number;
  lastMeasure: number;
  tempoBpm: number;
  fits: readonly Fit[];
}>;

/**
 * How an excerpt is fitted to a level, and the patterns it is expected to contain once adapted.
 */
export type Fit = Readonly<{
  level: number;
  adaptations: readonly Adaptation[];
  patterns: PatternSet.PatternSet;
}>;

/**
 * Increase this whenever the levels' bounds, adaptation, the grade table, the order of the pattern catalog,
 * or the stored form of a piece's index change. Changing it alone lets the built-in pieces be indexed again from candidates kept from an earlier analysis.
 */
const indexingVersion = 11;

/**
 * The version of a piece's index, which changes whenever its candidates or what is worked out from them change, so that stored indexes are redone.
 * It joins the analyser's version, which covers the candidates, with `indexingVersion`.
 */
export const version = Analysis.version * 100 + indexingVersion;

export function ofAnalysis(analysis: Analysis.Analysis): PieceIndex {
  return withExcerpts(
    analysis,
    filterMap(excerptOf, candidatesToFit(analysis)),
  );
}

/**
 * The candidates that may become excerpts: those that keep within one section, and of those with the same music,
 * as when a piece repeats a passage or brings it back in another key, only the first.
 * The piece's grade still takes every candidate into account.
 */
export function candidatesToFit(analysis: Analysis.Analysis): Candidate[] {
  const seen = new Set<number>();
  const kept: Candidate[] = [];
  for (const candidate of analysis.candidates) {
    if (candidate.segment.crossesSection) continue;
    if (seen.has(candidate.fingerprint)) continue;
    seen.add(candidate.fingerprint);
    kept.push(candidate);
  }
  return kept;
}

/**
 * The index of an analysed piece, given the excerpts of its candidates, as `excerptOf` works them out.
 * At each level, music whose melody an earlier excerpt already offers, in all measures but at most one, is left out, so that a tune the piece plays again over another accompaniment or with another cadence is offered once.
 */
export function withExcerpts(
  analysis: Analysis.Analysis,
  excerpts: readonly Excerpt[],
): PieceIndex {
  return {
    pieceId: analysis.pieceId,
    analyserVersion: version,
    grade: PieceGrade.ofAnalysis(analysis),
    excerpts: RepeatedMelody.onceEachMelody(analysis.candidates, excerpts),
  };
}

/**
 * The levels a candidate can be fitted to, or nothing when it fits none or carries on into another section.
 */
export function excerptOf(candidate: Candidate): Excerpt | undefined {
  if (candidate.segment.crossesSection) return undefined;
  const fits = Level.all.flatMap((level) => fitsAt(candidate, level));
  if (fits.length === 0) return undefined;
  return {
    firstMeasure: candidate.segment.firstMeasure,
    lastMeasure: candidate.segment.lastMeasure,
    tempoBpm: candidate.tempoBpm,
    fits,
  };
}

/**
 * The ways of fitting a candidate to a level, the preferred one first.
 */
function fitsAt(candidate: Candidate, level: number): Fit[] {
  const first = Adapt.toLevel(level, candidate);
  if (first === undefined) return [];
  return [first, ...Adapt.inNewKeys(level, candidate)].map((fitted) =>
    fitOf(level, fitted),
  );
}

function fitOf(level: number, fitted: Adapt.Fitted): Fit {
  return {
    level,
    adaptations: fitted.adaptations,
    patterns: PatternSet.fromIds(fitted.patternIds),
  };
}

export function isCurrent(pieceIndex: PieceIndex): boolean {
  return pieceIndex.analyserVersion === version;
}

/**
 * A piece with no excerpts and no grade. With an outdated version, it stands for an analysis that is to be redone.
 */
export function withoutExcerpts(
  pieceId: string,
  analyserVersion: number,
): PieceIndex {
  return { pieceId, analyserVersion, grade: undefined, excerpts: [] };
}

// ENCODING

export function encode(pieceIndex: PieceIndex): Json {
  return {
    pieceId: pieceIndex.pieceId,
    analyserVersion: pieceIndex.analyserVersion,
    grade: PieceGrade.encode(pieceIndex.grade),
    excerpts: pieceIndex.excerpts.map(encodeExcerpt),
  };
}

/**
 * Writes an excerpt as a flat list of numbers: its first and last measures, its tempo,
 * and then, for each group of levels that share the same adaptations and patterns:
 * the levels as bits (bit 0 for the Initial level, bit 1 for Level 1), the adaptations' code, how many numbers the pattern set takes, and those numbers.
 */
function encodeExcerpt(excerpt: Excerpt): Json {
  return [
    excerpt.firstMeasure,
    excerpt.lastMeasure,
    excerpt.tempoBpm,
    ...groupsOf(excerpt.fits).flatMap(groupNumbers),
  ];
}

type Group = Readonly<{
  levels: number;
  code: number;
  patterns: readonly number[];
}>;

function groupsOf(fits: readonly Fit[]): Group[] {
  let groups: readonly Group[] = [];
  for (const fit of fits) groups = addToGroups(fit, groups);
  return [...groups].reverse();
}

function addToGroups(fit: Fit, groups: readonly Group[]): readonly Group[] {
  const code = AdaptationCode.fromAdaptations(fit.adaptations);
  const patterns = PatternSet.toWords(fit.patterns);
  const levelBit = 1 << fit.level;
  const isSame = (group: Group) =>
    group.code === code && equals(group.patterns, patterns);
  if (groups.some(isSame)) {
    return groups.map((group) =>
      isSame(group) ? { ...group, levels: group.levels | levelBit } : group,
    );
  }
  return [{ levels: levelBit, code, patterns }, ...groups];
}

function groupNumbers(group: Group): number[] {
  return [group.levels, group.code, group.patterns.length, ...group.patterns];
}

// DECODING

/**
 * Records stored by earlier versions of the analyser, which may have another shape, decode with no excerpts, so that their analysis is redone.
 */
export const decoder: D.Decoder<PieceIndex> = D.andThen(
  ({
    pieceId,
    analyserVersion,
  }: Readonly<{ pieceId: string; analyserVersion: number }>) =>
    analyserVersion === version
      ? D.map(
          ({
            grade,
            excerpts,
          }: Readonly<{
            grade: PieceGrade.PieceGrade | undefined;
            excerpts: Excerpt[];
          }>): PieceIndex => ({
            pieceId,
            analyserVersion,
            grade,
            excerpts,
          }),
          D.combine({
            grade: D.field("grade", PieceGrade.decoder),
            excerpts: D.field("excerpts", D.list(excerptDecoder)),
          }),
        )
      : D.succeed(withoutExcerpts(pieceId, analyserVersion)),
  D.combine({
    pieceId: D.field("pieceId", D.string),
    analyserVersion: D.field("analyserVersion", D.int),
  }),
);

export const excerptDecoder: D.Decoder<Excerpt> = D.andThen(
  (numbers: readonly number[]) => {
    const [firstMeasure, lastMeasure, tempoBpm, ...groups] = numbers;
    if (
      firstMeasure === undefined ||
      lastMeasure === undefined ||
      tempoBpm === undefined
    ) {
      return D.fail<Excerpt>("An excerpt needs its measures and tempo.");
    }
    return D.succeed({
      firstMeasure,
      lastMeasure,
      tempoBpm,
      fits: sortBy((fit: Fit) => fit.level, fitsFrom(groups)),
    });
  },
  D.list(D.int),
);

function fitsFrom(numbers: readonly number[]): Fit[] {
  const fits: Fit[] = [];
  let position = 0;
  while (position + 3 <= numbers.length) {
    const levels = numbers[position] as number;
    const code = numbers[position + 1] as number;
    const wordCount = Math.max(0, numbers[position + 2] as number);
    const wordsStart = position + 3;
    const adaptations = AdaptationCode.toAdaptations(code);
    const patterns = PatternSet.fromWords(
      numbers.slice(wordsStart, wordsStart + wordCount),
    );
    for (const level of levelsIn(levels)) {
      fits.push({ level, adaptations, patterns });
    }
    position = wordsStart + wordCount;
  }
  return fits;
}

function levelsIn(bits: number): number[] {
  return Level.all.filter((level) => (bits & (1 << level)) !== 0);
}
