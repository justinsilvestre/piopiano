/** Finds where the theme of a set of variations ends, from the "Form:" lines of its RomanText analysis. */

/** The last measure before the first line marking a variation, or undefined where the file marks none. */
export function themeEndOf(text: string): number | undefined {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  const marked = lines.findIndex((line) => /^Form:\s*Var/i.test(line));
  if (marked < 0) return undefined;
  const firstOfVariation = lines
    .slice(marked)
    .map((line) => /^m(\d+)/.exec(line)?.[1])
    .find((measure) => measure !== undefined);
  return firstOfVariation === undefined
    ? undefined
    : Number(firstOfVariation) - 1;
}
