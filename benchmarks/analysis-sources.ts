/**
 * Where each analysis of a piece in the When in Rome corpus comes from, as its file name and its "Analyst:" header say,
 * and whether two analyses are independent enough for their agreement to count.
 */

/**
 * An analysis's origin: the corpus or analyst it comes from, as one short name, the analyst as the header gives it,
 * the origin it was made from where the header says so, and the address of the file it was converted from, if given.
 */
export type Source = Readonly<{
  file: string;
  origin: string;
  analyst: string;
  derivedFrom: string | undefined;
  convertedFrom: string | undefined;
}>;

/** Two analyses' measure lines that are this share identical or more are taken for copies of one analysis. */
const COPY_SIMILARITY = 0.98;

export function sourceOf(file: string, text: string): Source {
  const analyst = /^Analyst:\s*(.*)$/im.exec(text)?.[1]?.trim() ?? "";
  const convertedFrom = /converted from (\S+)/i.exec(analyst)?.[1];
  return {
    file,
    origin: originOf(file, analyst),
    analyst,
    derivedFrom: /after Tsung-Ping Chen/i.test(analyst) ? "BPS" : undefined,
    convertedFrom,
  };
}

function originOf(file: string, analyst: string): string {
  if (/TAVERN.*Encoder a/i.test(analyst)) return "TAVERN encoder a";
  if (/TAVERN.*Encoder b/i.test(analyst)) return "TAVERN encoder b";
  if (/DCML/.test(analyst)) return "DCML";
  if (/after Tsung-Ping Chen/i.test(analyst)) return "Gotham after BPS";
  if (/Tsung-Ping Chen/i.test(analyst)) return "BPS";
  if (/Mark Gotham/i.test(analyst)) return "Gotham";
  if (file === "analysis_DT.txt" || /Tymoczko/.test(analyst))
    return analyst === "" ? "DT, analyst not named" : `DT: ${analyst}`;
  return analyst === "" ? "not named" : analyst;
}

/**
 * Why the two analyses do not count as independent, or undefined where they do: both from one origin,
 * one made from the other's origin, or measure lines so alike that one is a copy of the other.
 */
export function dependenceOf(
  one: Readonly<{ source: Source; text: string }>,
  other: Readonly<{ source: Source; text: string }>,
): string | undefined {
  const similarity = measureLineSimilarity(one.text, other.text);
  if (one.source.origin === other.source.origin)
    return `both from ${one.source.origin}`;
  if (
    one.source.derivedFrom === other.source.origin ||
    other.source.derivedFrom === one.source.origin
  )
    return `one is made from the other's source (${one.source.derivedFrom ?? other.source.derivedFrom})`;
  if (similarity >= COPY_SIMILARITY)
    return `copies: ${(similarity * 100).toFixed(0)}% of measure lines identical`;
  return undefined;
}

/** The share of measure lines, ignoring spacing and variant lines, that the two texts have in common, out of the longer text's. */
export function measureLineSimilarity(one: string, other: string): number {
  const linesOf = (text: string) =>
    text
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/\s+/g, " "))
      .filter((line) => /^m\d+\b/.test(line) && !/^m\d+var/.test(line));
  const ones = linesOf(one);
  const others = new Set(linesOf(other));
  const shared = ones.filter((line) => others.has(line)).length;
  return shared / Math.max(ones.length, others.size, 1);
}
