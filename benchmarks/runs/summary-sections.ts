/**
 * Writes the sections of the summary for groups of pieces, by kind or one piece each, in the order a reader should take them:
 * the readings the engine offers first, the preferred reading last, as one of those offered.
 */

import {
  type AgreementRow,
  agreementTable,
  disagreementTable,
} from "../analysts/analyst-report.ts";
import { summedPairTotals } from "../analysts/analyst-totals.ts";
import { summedAgreedFigures } from "../readings/agreed-readings.ts";
import { AGREED_EXPLANATION, agreedTable } from "../readings/agreed-report.ts";
import {
  type PieceSummary,
  summaryTable,
} from "../readings/agreement-report.ts";
import { summed } from "../readings/agreement-totals.ts";
import {
  DIFFERENCE_EXPLANATION,
  differenceTable,
} from "../readings/difference-report.ts";
import { summedDifferences } from "../readings/expert-differences.ts";
import { summedRetentions } from "../readings/reading-retention.ts";
import {
  RETENTION_EXPLANATION,
  retentionTable,
} from "../readings/retention-report.ts";
import {
  agreedSections,
  markedName,
  momentSections,
  type PlaceTable,
} from "./offering-sections.ts";
import type { PieceMeasurement } from "./piece-agreement.ts";

/** A piece's figures as the summary needs them, without its label-by-label details. */
export type PieceResult = Readonly<{ name: string; kind: string }> &
  Omit<PieceMeasurement, "details">;

export type Group = Readonly<{ name: string; pieces: readonly PieceResult[] }>;

const PREFERRED_EXPLANATION =
  "Of the labels' time, event by event, the share during which the likeliest way of hearing at the last event has the expert's key, root, chord (root and triad quality, a seventh chord agreeing with its triad and a cadential six-four agreeing in either reading), and that chord with the same member in the bass, the last out of the time where the expert's figure settles the bass. Events and labels say how much music the line covers.";

const BETWEEN_EXPLANATION =
  "The two experts' analyses compared span by span over the same measures, with the comparison of `npm run bench:analysts`, as shares of the time compared. Here both analyses are placed on the score's own time (a pickup at its real length, second endings read, the last label running to the end of the passage), so a figure can differ slightly from that benchmark's for the same piece.";

export function sections(
  groups: readonly Group[],
  placeTable: PlaceTable,
): readonly string[] {
  const experts = groups.flatMap(expertRowsOf);
  const pairs = groups.flatMap(pairRowOf);
  return [
    "### Is the experts' reading among those the engine offers?",
    RETENTION_EXPLANATION,
    retentionTable(
      experts,
      summedRetentions(experts.flatMap((row) => row.retentions ?? [])),
    ),
    "### Where the experts agree",
    AGREED_EXPLANATION,
    agreedTable(groups.map(agreedRowOf)),
    ...agreedSections(groups, placeTable),
    ...(pairs.length === 0 ? [] : differenceSections(groups)),
    ...momentSections(groups),
    ...(pairs.length === 0 ? [] : betweenSections(pairs)),
    "### The preferred reading, one of those offered, against each expert",
    PREFERRED_EXPLANATION,
    summaryTable(experts, summed(experts.flatMap((row) => row.totals ?? []))),
  ];
}

function differenceSections(groups: readonly Group[]): readonly string[] {
  const paired = groups.filter((group) => pairRowOf(group).length > 0);
  return [
    "### Where the experts differ",
    DIFFERENCE_EXPLANATION,
    differenceTable(
      paired.map(({ name, pieces }) => ({
        name,
        differences: summedDifferences(
          pieces.flatMap((piece) => piece.differences ?? []),
        ),
      })),
    ),
  ];
}

function betweenSections(pairs: readonly AgreementRow[]): readonly string[] {
  return [
    "### The experts against each other",
    BETWEEN_EXPLANATION,
    agreementTable(pairs),
    disagreementTable(pairs),
  ];
}

function agreedRowOf(group: Group) {
  return {
    name: markedName(group),
    figures: summedAgreedFigures(group.pieces.map((piece) => piece.agreed)),
  };
}

/** A row per expert of the group, named after the group and the expert, summed over the group's pieces. */
function expertRowsOf({ name, pieces }: Group): readonly PieceSummary[] {
  const names = [
    ...new Set(
      pieces.flatMap((piece) => piece.experts.map((each) => each.expert)),
    ),
  ];
  return names.map((expert) => {
    const figures = pieces.flatMap((piece) =>
      piece.experts.filter((each) => each.expert === expert),
    );
    return {
      name: `${name} · ${expert}`,
      events: sumOf(pieces.map((piece) => piece.events)),
      labels: sumOf(figures.map((each) => each.labels)),
      totals: summed(figures.map((each) => each.totals)),
      retentions: summedRetentions(figures.map((each) => each.retentions)),
      failure: undefined,
    };
  });
}

function pairRowOf({ name, pieces }: Group): readonly AgreementRow[] {
  const all = pieces.flatMap((piece) => piece.between ?? []);
  return all.length === 0
    ? []
    : [{ name, pairs: all.length, totals: summedPairTotals(all) }];
}

const sumOf = (values: readonly number[]) =>
  values.reduce((sum, each) => sum + each, 0);
