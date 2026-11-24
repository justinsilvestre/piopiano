/**
 * The phrases experts mark in a piece, by where each begins and where its goal arrives, in whole notes from the start of the passage.
 * DCML's annotators mark where a phrase begins with `{` and where it ends with `}`, on the label of its first chord and of its goal,
 * in their own harmonies tables; `}{` ends one phrase and begins the next on the same chord.
 * The TAVERN encoders mark only where a phrase ends, with `||` after the label of its goal, so each of their phrases begins with the label after the mark before.
 */

import type { PhraseBounds } from "../phrases/phrase-standing.ts";
import { phraseMarksOf } from "./phrase-marks.ts";
import { fraction, parseTable } from "./phrase-starts.ts";
import type { MeasureSpan, PlacedLabel } from "./place-labels.ts";

/**
 * The phrases of a DCML harmonies table, in order. Of a measure written with several endings, the last ending's marks are read.
 * Where the goal chord arrives decorated, as V with a six-four over it, DCML marks the end on that chord and the cadence on its resolution,
 * so a phrase whose end bears no cadence label ends where a cadence labelled within a measure after it arrives, and with that cadence.
 * A phrase begun by `}{` is marked as elided: it begins on the goal of the phrase before.
 */
export function dcmlPhrasesOf(
  table: string,
  spans: ReadonlyMap<number, MeasureSpan>,
): readonly PhraseBounds[] {
  const rows = lastEndingsOf(parseTable(table)).flatMap((row) => {
    const span = spans.get(Number(row.mn));
    return span === undefined
      ? []
      : [{ row, onset: span.start + fraction(row.mn_onset), span }];
  });
  const phrases: PhraseBounds[] = [];
  let start: number | undefined;
  let isElided = false;
  rows.forEach(({ row, onset, span }, index) => {
    const mark = row.phraseend ?? "";
    if (mark.includes("}")) {
      const cadence = rows
        .slice(index)
        .find(
          (each) =>
            each.row.cadence !== "" &&
            each.row.cadence !== undefined &&
            each.onset < onset + span.length - 1e-6,
        );
      phrases.push({
        start,
        end: cadence?.onset ?? onset,
        cadence: cadence !== undefined,
        ...(isElided ? { elided: true } : {}),
      });
      start = undefined;
      isElided = false;
    }
    if (mark.includes("{")) {
      start = onset;
      isElided = mark.includes("}{");
    }
  });
  return phrases;
}

function lastEndingsOf(rows: ReturnType<typeof parseTable>) {
  const lastColumn = new Map<string, number>();
  for (const row of rows)
    lastColumn.set(
      row.mn ?? "",
      Math.max(lastColumn.get(row.mn ?? "") ?? 0, Number(row.mc)),
    );
  return rows.filter((row) => lastColumn.get(row.mn ?? "") === Number(row.mc));
}

/** The phrases an expert who marks phrase ends with `||` gives, from the expert's analysis and its labels placed in time. */
export function markedPhrasesOf(
  text: string,
  labels: readonly PlacedLabel[],
): readonly PhraseBounds[] {
  let next = 0;
  return phraseMarksOf(text).flatMap((mark) => {
    const at = labels.findIndex(
      (each) =>
        each.measure === mark.measure && Math.abs(each.beat - mark.beat) < 1e-6,
    );
    const goal = labels[at];
    if (goal === undefined) return [];
    const start = labels[next]?.onset;
    next = at + 1;
    return [{ start, end: goal.onset }];
  });
}
