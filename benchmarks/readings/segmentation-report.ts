/** Writes how the preferred chords divide the music against each expert, beside how the other expert divides it. */

import { share, wholeNotes } from "../runs/figure-format.ts";
import type { ExpertSegmentation } from "./chord-segmentation.ts";
import {
  type SegmentationScore,
  summedSegmentationScores,
} from "./segmentation-score.ts";

/** A row of the table: a group of pieces and one expert, with that expert's scores in each piece. */
export type SegmentationRow = Readonly<{
  name: string;
  scores: readonly ExpertSegmentation[];
}>;

export const SEGMENTATION_EXPLANATION =
  "Where the preferred chords change, against where each expert's chords change, whatever the chords are: Micchi et al.'s over- and under-segmentation scores (ISMIR 2021, p. 447), from the directional Hamming distance. A change of chord is a change of root or triad quality, as in the tables above: a seventh chord counts as its triad, a tonic six-four as the dominant, and a new bass under the same chord is no change. Over: the share of the expert's time that lies within the one preferred chord covering most of each of the expert's chords; it falls as the engine divides an expert's chord into several. Under: the same with the roles turned round; it falls as the engine joins the expert's chords into one. At the time, each event's chord comes from the snapshot at that event; in hindsight, from the last snapshot. The other expert's chords, scored the same way, show how far two experts' divisions differ.";

export function segmentationTable(rows: readonly SegmentationRow[]): string {
  return [
    "| | Whole notes | Preferred at the time: over / under | Preferred in hindsight: over / under | The other expert: over / under |",
    "|---|---|---|---|---|",
    ...rows.map(rowOf),
  ].join("\n");
}

function rowOf({ name, scores }: SegmentationRow): string {
  const summed = (pick: (each: ExpertSegmentation) => SegmentationScore[]) =>
    summedSegmentationScores(scores.flatMap(pick));
  const atTheTime = summed((each) => [each.atTheTime]);
  const others = scores.flatMap((each) =>
    each.otherExpert === undefined ? [] : [each.otherExpert],
  );
  return `| ${name} | ${wholeNotes(atTheTime.time)} | ${scoresOf(atTheTime)} | ${scoresOf(summed((each) => [each.hindsight]))} | ${others.length === 0 ? "–" : scoresOf(summedSegmentationScores(others))} |`;
}

const scoresOf = ({
  time,
  overSegmentation,
  underSegmentation,
}: SegmentationScore) =>
  `${share(time - overSegmentation, time)} / ${share(time - underSegmentation, time)}`;
