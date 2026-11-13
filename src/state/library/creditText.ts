/**
 * Recognizes what a line of text printed on a score is: a placeholder left by notation software,
 * a credit for an arrangement, a catalogue number, or a line that names something other than the
 * piece or its composer, such as the rights holder or a lyricist.
 */
import { member } from "#core/list.ts";

/**
 * Whether the text is one that notation software puts in a new score in place of real details,
 * such as "Untitled score" or "Composer / arranger".
 */
export function isPlaceholder(text: string): boolean {
  return member(text.trim().toLowerCase(), placeholders);
}

const placeholders = [
  "untitled score",
  "untitled",
  "title",
  "subtitle",
  "composer",
  "composer / arranger",
  "composer/arranger",
  "arranger",
  "lyricist",
  "words",
  "copyright",
  "score",
  "piano",
  "",
];

/**
 * Whether a line names something other than the piece, its composer, or its arranger: the rights
 * holder, a lyricist, a pair of dates, or a placeholder.
 */
export function isRoleLine(line: string): boolean {
  return isPlaceholder(line) || rightsOrLyrics.test(line) || dates.test(line);
}

const rightsOrLyrics = caseless(
  "^(©|\\(c\\)|copyright|public domain|words|lyrics|text by|poem|lyricist)|all rights reserved",
);

const dates = caseless(
  "^\\(?\\s*(c\\.\\s*)?\\d{3,4}\\s*[-–—]\\s*(\\d{3,4})?\\s*\\)?$",
);

/**
 * Splits a line that credits an arrangement, such as "Ludwig van Beethoven, arr. J. Smith", into
 * the text before the credit and the arranger's name.
 */
export function arrangement(
  line: string,
): Readonly<{ before: string; arranger: string }> | undefined {
  const [, before, arranger] = line.match(arrangementCredit) ?? [];
  if (arranger === undefined) return undefined;
  return {
    before: trimPunctuation(before ?? ""),
    arranger: trimPunctuation(arranger),
  };
}

const arrangementCredit = caseless(
  "^(.*?)\\s*\\b(?:arr\\.|arranged|arrangement|transcribed|transcription)(?:\\s+for\\s+\\w+)?(?:\\s+by)?\\s*:?\\s+(.+)$",
);

/** Takes a composer's name out of a line such as "Music by Erik Satie (1866–1925)". */
export function cleanName(line: string): string {
  return trimPunctuation(
    line.replace(namePrefix, "").replace(trailingDates, ""),
  );
}

const namePrefix = caseless(
  "^\\s*(music|composed|written)?\\s*by\\s+|^\\s*composer\\s*:\\s*",
  "gi",
);

const trailingDates = caseless(
  "[\\s,]*\\(?\\s*(c\\.\\s*)?\\d{3,4}\\s*[-–—]\\s*(\\d{3,4})?\\s*\\)?\\s*$",
  "gi",
);

/** Whether the text is only a catalogue number, such as "BWV 846" or "Op. 28 No. 20". */
export function isCatalogueNumber(text: string): boolean {
  return text.length < 40 && catalogueNumber.test(text);
}

const catalogueNumber = caseless(
  "^(op\\.?|opus|bwv|hwv|kv|k\\.?|hob\\.?|d\\.?|rv|woo|sz\\.?|twv|no\\.?|nr\\.?)\\s*\\d+[a-z]?([\\s,./-]*(no\\.?|nr\\.?)?\\s*[\\d]+[a-z]?)*$",
);

function trimPunctuation(text: string): string {
  return text.replace(punctuationAtEnds, "");
}

const punctuationAtEnds = caseless("^[\\s,;:/–—-]+|[\\s,;:/–—-]+$", "gi");

function caseless(pattern: string, flags = "i"): RegExp {
  return new RegExp(pattern, flags);
}
