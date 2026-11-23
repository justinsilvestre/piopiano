/** Placing the bars of a row drawn by lines, as the groups and phrases rows are (see `harmonicAnalysisLines.ts`). */
import { rowsOf } from "#state/page/harmonicAnalysisRows.ts";

type Span = Readonly<{ start: number; end: number }>;

/**
 * The row of each span, from 0 for the top row: each line given in a row of its own, in the order of the lines, and every span with no line beneath them all,
 * placed as `rowsOf` places them. Where `beneath` gives the index of another span with no line, the span lies in a row below that one's.
 * The spans of one line must not overlap.
 */
export function rowsByLine(
  onsets: readonly number[],
  spans: readonly Span[],
  beneath: readonly (number | undefined)[],
  lines: readonly (number | undefined)[],
): number[] {
  const present = [...new Set(lines.filter((line) => line !== undefined))].sort(
    (one, other) => one - other,
  );
  const rest = spans.flatMap((_, index) =>
    lines[index] === undefined ? [index] : [],
  );
  const restRows = rowsOf(
    onsets,
    rest.map((index) => spans[index] as Span),
    rest.map((index) => {
      const above = rest.indexOf(beneath[index] ?? -1);
      return above < 0 ? undefined : above;
    }),
  );
  return spans.map((_, index) => {
    const line = lines[index];
    return line === undefined
      ? present.length + (restRows[rest.indexOf(index)] ?? 0)
      : present.indexOf(line);
  });
}

/** How many of the lines a folded row keeps its bars lie on, each line in a row of its own at the top. */
export function linesOf(
  bars: readonly Readonly<{ line?: number | undefined }>[],
): number {
  return new Set(
    bars.flatMap(({ line }) =>
      line !== undefined && line <= LAST_LINE_KEPT ? [line] : [],
    ),
  ).size;
}

/** The last line a folded row keeps: the likeliest other division. A form of that division's phrases lies behind the fold. */
const LAST_LINE_KEPT = 3;
