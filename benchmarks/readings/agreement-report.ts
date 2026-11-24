/** Writes the agreement of the likeliest way of hearing with an expert as Markdown: a table per piece, and a summary of several pieces. */
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import { keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import type { ExpertChord } from "../references/chord-of-numeral.ts";
import type { Totals } from "./agreement-totals.ts";
import type { LabelAgreement } from "./label-agreement.ts";
import type { Retentions } from "./reading-retention.ts";
import { labelRetentionCells } from "./retention-report.ts";

/**
 * One line of the summary: its name, how many events and labels it holds (as information about the music, not as a figure),
 * and its totals and its labels' retentions summed, or why it has none.
 */
export type PieceSummary = Readonly<{
  name: string;
  events: number;
  labels: number;
  totals: Totals | undefined;
  retentions: Retentions | undefined;
  failure: string | undefined;
}>;

/** A row per label: what the expert names, what the likeliest way of hearing takes at its onset, and the shares of its time. */
export function pieceTable(
  agreements: readonly LabelAgreement[],
  retentions: readonly Retentions[],
): string {
  return [
    "| Place | Expert key | Numeral | Expert chord | Key offered (hindsight) | Key likelihood | Chord offered (hindsight) | Chord likelihood | Event | Preferred key | Preferred chord | Preferred numeral | Key preferred | Root preferred | Chord preferred | Inversion preferred |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...agreements.map((each, index) => rowOf(each, retentions[index])),
  ].join("\n");
}

/**
 * The summary table: per line, the share of the labels' time during which the likeliest way of hearing has the expert's key, root,
 * chord, and chord with the same member in the bass, the last out of the time where the expert's figure settles the bass.
 */
export function summaryTable(
  pieces: readonly PieceSummary[],
  total: Totals,
): string {
  return [
    "| | Events | Labels | Key | Root | Chord | Inversion |",
    "|---|---|---|---|---|---|---|",
    ...pieces.map(
      (piece) =>
        `| ${piece.name} | ${piece.events} | ${piece.labels} | ${shareCells(piece)} |`,
    ),
    `| **Total** | ${sumOf(pieces, "events")} | ${sumOf(pieces, "labels")} | ${shareCells({ totals: total, failure: undefined })} |`,
  ].join("\n");
}

function shareCells({
  totals,
  failure,
}: Pick<PieceSummary, "totals" | "failure">): string {
  if (totals === undefined) return `failed: ${failure ?? ""} | | |`;
  return [
    share(totals.key, totals.time),
    share(totals.root, totals.time),
    share(totals.chord, totals.time),
    share(totals.inversion, totals.inversionOf),
  ].join(" | ");
}

function rowOf(each: LabelAgreement, retentions: Retentions | undefined) {
  const { label, heard, overTime } = each;
  const kept =
    retentions === undefined
      ? " |  |  | "
      : labelRetentionCells(retentions.hindsight);
  return [
    `| m${label.measure} b${Number(label.beat.toFixed(2))}`,
    keyName(label.key),
    label.numeral,
    expertChordName(label.chord),
    kept,
    each.event ?? "–",
    heard.key ? keyName(heard.key) : "–",
    heardChordName(heard.chord, heard.inversion),
    heard.numeral ?? "–",
    share(overTime.keyTime, overTime.time),
    share(overTime.rootTime, overTime.time),
    share(overTime.chordTime, overTime.time),
    `${share(overTime.inversionTime, overTime.inversionOfTime)} |`,
  ].join(" | ");
}

function expertChordName(chord: ExpertChord | undefined): string {
  if (chord === undefined) return "unread";
  const seventh = chord.hasSeventh ? " with 7th" : "";
  return `${nameOf(chord.root)} ${chord.quality}${seventh}, bass ${chord.inversion ?? "?"}`;
}

function heardChordName(
  chord: Chord | undefined,
  inversion: number | undefined,
): string {
  return chord === undefined
    ? "–"
    : `${nameOf(chord.root)} ${chord.quality}, bass ${inversion ?? "?"}`;
}

/** A share in percent, or a dash where there is no time to share. */
const share = (part: number, whole: number) =>
  whole <= 0 ? "–" : `${((part / whole) * 100).toFixed(1)}%`;

const sumOf = (pieces: readonly PieceSummary[], field: "events" | "labels") =>
  pieces.reduce((sum, piece) => sum + piece[field], 0);
