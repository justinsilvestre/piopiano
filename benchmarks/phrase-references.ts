/**
 * The phrases experts mark in a piece, by where each begins and where its goal arrives, in whole notes from the start of the passage.
 * DCML's annotators mark where a phrase begins with `{` and where it ends with `}`, on the label of its first chord and of its goal,
 * in their own harmonies tables; `}{` ends one phrase and begins the next on the same chord.
 * The TAVERN encoders mark only where a phrase ends, with `||` after the label of its goal, so each of their phrases begins with the label after the mark before.
 */
import { phraseMarksOf } from "./phrase-marks.ts";
import type { PhraseBounds } from "./phrase-standing.ts";
import { fraction, parseTable } from "./phrase-starts.ts";
import type { MeasureSpan, PlacedLabel } from "./place-labels.ts";

/** The phrases of a DCML harmonies table, in order. Of a measure written with several endings, the last ending's marks are read. */
export function dcmlPhrasesOf(
  table: string,
  spans: ReadonlyMap<number, MeasureSpan>,
): readonly PhraseBounds[] {
  const rows = parseTable(table);
  const lastColumn = new Map<string, number>();
  for (const row of rows)
    lastColumn.set(
      row.mn ?? "",
      Math.max(lastColumn.get(row.mn ?? "") ?? 0, Number(row.mc)),
    );
  const phrases: PhraseBounds[] = [];
  let start: number | undefined;
  for (const row of rows) {
    const mark = row.phraseend ?? "";
    const span = spans.get(Number(row.mn));
    if (lastColumn.get(row.mn ?? "") !== Number(row.mc) || span === undefined)
      continue;
    const onset = span.start + fraction(row.mn_onset);
    if (mark.includes("}")) {
      phrases.push({ start, end: onset });
      start = undefined;
    }
    if (mark.includes("{")) start = onset;
  }
  return phrases;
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
