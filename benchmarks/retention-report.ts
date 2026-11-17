/** Writes as Markdown how far the analysis offers the experts' readings among its rival hypotheses, at the time and in hindsight. */
import type {
  LayerRetention,
  Retention,
  Retentions,
} from "./reading-retention.ts";

/** One piece's line in the table: its name and its labels' retentions summed, or nothing where the analysis failed. */
type PieceRetentions = Readonly<{
  name: string;
  retentions: Retentions | undefined;
}>;

const FIGURES = [
  "Key offered",
  "Key likelihood",
  "Keys offered per moment",
  "Chord offered",
  "Chord likelihood",
  "Chords offered per moment",
];

const TITLES = [
  ...FIGURES.map((each) => `${each} (at the time)`),
  ...FIGURES.map((each) => `${each} (hindsight)`),
];

/** Says in a sentence each what the figures of the table are. */
export const RETENTION_EXPLANATION = [
  "Key offered, Chord offered: the share of the labels' time during which at least one hypothesis the screen shows at the event reads the key, or the root and triad quality, as the expert does (a cadential six-four counts in either reading).",
  "Key likelihood, Chord likelihood: the greatest likelihood among those hypotheses at each event, 0 where there is none, averaged over the labels' time.",
  "Keys offered per moment, Chords offered per moment: the number of distinct keys, or chords by root and quality, among the hypotheses the screen shows at each event, averaged over the labels' time.",
  "Figures at the time come from the snapshot at the last event that begins within each label's span; hindsight figures come from the passage's last snapshot.",
].join(" ");

export function retentionTable(
  pieces: readonly PieceRetentions[],
  total: Retentions,
): string {
  return [
    `| Piece | ${TITLES.join(" | ")} |`,
    `|---|${TITLES.map(() => "---").join("|")}|`,
    ...pieces.map(
      (piece) => `| ${piece.name} | ${cellsOf(piece.retentions)} |`,
    ),
    `| **Total** | ${cellsOf(total)} |`,
  ].join("\n");
}

/** The hindsight shares of the key's and the chord's time offered, and their average likelihoods, as cells of a label's row. */
export function labelRetentionCells(retention: Retention): string {
  return [
    share(retention.key.kept, retention.time),
    average(retention.key.likelihood, retention.time),
    share(retention.chord.kept, retention.time),
    average(retention.chord.likelihood, retention.time),
  ].join(" | ");
}

function cellsOf(retentions: Retentions | undefined): string {
  if (retentions === undefined) return TITLES.map(() => "").join(" | ");
  return [retentions.atTheTime, retentions.hindsight]
    .flatMap((each) => [
      ...layerCells(each.key, each.time),
      ...layerCells(each.chord, each.time),
    ])
    .join(" | ");
}

function layerCells(layer: LayerRetention, time: number): readonly string[] {
  return [
    share(layer.kept, time),
    average(layer.likelihood, time),
    average(layer.readings, time),
  ];
}

const share = (part: number, time: number) =>
  `${((time === 0 ? 0 : part / time) * 100).toFixed(1)}%`;

const average = (sum: number, time: number) =>
  (time === 0 ? 0 : sum / time).toFixed(2);
