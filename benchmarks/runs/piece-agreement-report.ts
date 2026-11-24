/**
 * Writes one piece's measurement as Markdown, in the order a reader should take it: every place where the experts' shared reading is not preferred,
 * what the engine offers where the experts differ, the single ideas it leaves unseen, and then each expert label by label.
 */

import {
  agreementTable,
  disagreementTable,
} from "../analysts/analyst-report.ts";
import { bassPartingSection } from "../bass/bass-parting-report.ts";
import { cadenceLines } from "../cadences/cadence-report.ts";
import {
  ideaPatternLine,
  isPatternUnoffered,
} from "../ideas/idea-pattern-report.ts";
import { ideaLine, isUnseen } from "../ideas/idea-report.ts";
import { pedalLines } from "../ideas/pedal-report.ts";
import { phraseLines } from "../phrases/phrase-report.ts";
import { placeCountWords, placeLine } from "../readings/agreed-report.ts";
import { pieceTable, summaryTable } from "../readings/agreement-report.ts";
import { differenceTable } from "../readings/difference-report.ts";
import { momentTable } from "../readings/moment-report.ts";
import { retentionTable } from "../readings/retention-report.ts";
import { type Alignment, isClearlyAligned } from "../references/label-fit.ts";
import {
  type ScreenLink,
  screenSentenceOf,
  screenSuffixOf,
} from "../references/screen-passage.ts";
import type {
  ExpertDetail,
  ExpertFigures,
  PieceMeasurement,
} from "./piece-agreement.ts";

export function pieceReport(
  name: string,
  piece: PieceMeasurement,
  screen: ScreenLink,
): string {
  const naming =
    piece.experts.length > 1 ? "both experts name" : "the expert names";
  const unseen = piece.ideas.filter(isUnseen);
  return [
    `# ${name}`,
    `${passageWords(piece.lastMeasure)} ${piece.events} events.`,
    "## Where the experts agree and the engine prefers another reading",
    `Every place where, in hindsight, the engine does not prefer the experts' shared reading. A place is an unbroken stretch in one parting, and it may cover several of the experts' readings. Within chords and within keys, the places it dropped come first, then those it never offered, then those it offers but does not prefer, and the longest first within each. ${screenSentenceOf(screen)}`,
    ...(["Chord", "Key"] as const).flatMap((layer) =>
      layerPlaces(piece, layer, naming, screen),
    ),
    ...bassPartingSection({ ...piece, experts: piece.experts.length }, screen),
    ...(piece.between === undefined ? [] : betweenSections(name, piece)),
    "## Single ideas the engine sets aside or never opens",
    lines(unseen.map(ideaLine)),
    "## Single ideas whose own pattern the engine does not offer in hindsight",
    lines(piece.ideas.filter(isPatternUnoffered).map(ideaPatternLine)),
    "## Cadences",
    ...cadenceLines(piece.cadences),
    "## Phrases",
    ...phraseLines(piece.phrases),
    "## Pedal points",
    ...pedalLines(piece.pedals),
    ...piece.experts.flatMap((figures, index) =>
      expertSection(name, piece.events, figures, piece.details[index]),
    ),
    "",
  ].join("\n\n");
}

function layerPlaces(
  piece: PieceMeasurement,
  layer: "Chord" | "Key",
  naming: string,
  screen: ScreenLink,
): readonly string[] {
  const places = piece.partingPlaces.filter((each) => each.layer === layer);
  const counts = piece.agreed.partings[layer === "Key" ? "key" : "chord"];
  return [
    `### ${layer === "Key" ? "Keys" : "Chords"}`,
    placeCountWords(counts.places),
    lines(
      places.map(
        (each) => placeLine(each, naming) + screenSuffixOf(screen, each.where),
      ),
    ),
  ];
}

function betweenSections(name: string, piece: PieceMeasurement) {
  const totals = piece.between;
  return totals === undefined
    ? []
    : [
        "## Where the experts differ",
        differenceTable([{ name, differences: piece.differences }]),
        "Readings offered per moment:",
        momentTable([{ name, moments: piece.moments }]),
        "## The experts against each other",
        agreementTable([{ name, pairs: 1, totals }]),
        disagreementTable([{ name, pairs: 1, totals }]),
      ];
}

/** Says which measures were analysed. */
export function passageWords(lastMeasure: number | undefined): string {
  const end =
    lastMeasure === undefined
      ? "the end"
      : `m${lastMeasure} in the experts' numbering`;
  return `From the first measure to ${end}, as written: each measure once, the last of each set of endings, no repeats.`;
}

function expertSection(
  name: string,
  events: number,
  figures: ExpertFigures,
  detail: ExpertDetail | undefined,
): readonly string[] {
  const row = {
    name,
    events,
    labels: figures.labels,
    totals: figures.totals,
    retentions: figures.retentions,
    failure: undefined,
  };
  const unsettled = (detail?.agreements ?? [])
    .filter((each) => each.label.chord?.inversion === undefined)
    .map((each) => `m${each.label.measure} ${each.label.numeral}`);
  return [
    `## Against ${figures.expert}`,
    alignmentWords(figures.alignment),
    "Whether the expert's reading is among those the engine offers:",
    retentionTable([row], figures.retentions),
    "The preferred reading, one of those offered, by share of time:",
    summaryTable([row], figures.totals),
    pieceTable(detail?.agreements ?? [], detail?.retentions ?? []),
    `Labels whose figure does not settle the inversion: ${unsettled.join(", ") || "none"}.`,
  ];
}

/** Says how well the analysis fits the score's notes, and warns where it does not clearly fit better where it stands. */
export function alignmentWords(alignment: Alignment): string {
  const percent = (share: number) => `${(share * 100).toFixed(0)}%`;
  const warning = isClearlyAligned(alignment)
    ? ""
    : " **The analysis does not clearly fit the score better where it stands than moved by a measure, so the piece is left out of the totals.**";
  return `Two tones of the chord labelled (its root, for a label shorter than a beat) sound for ${percent(alignment.fit)} of the labels' time; with the analysis moved a measure earlier or later, at best ${percent(alignment.shifted)}.${warning}`;
}

const lines = (all: readonly string[]) =>
  all.length === 0 ? "None." : all.join("\n");
