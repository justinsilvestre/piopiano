/** A stretch of the passage, in whole notes from its start. */
export type TimeSpan = Readonly<{ start: number; end: number }>;

/** The parts of a span that none of the others cover, in order. */
export function subtractedSpans(
  span: TimeSpan,
  others: readonly TimeSpan[],
): readonly TimeSpan[] {
  const parts: TimeSpan[] = [];
  let start = span.start;
  for (const other of [...others].sort((a, b) => a.start - b.start)) {
    if (other.end <= start || other.start >= span.end) continue;
    if (other.start > start) parts.push({ start, end: other.start });
    start = Math.max(start, other.end);
  }
  if (start < span.end) parts.push({ start, end: span.end });
  return parts;
}
