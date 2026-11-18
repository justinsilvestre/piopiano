/**
 * Reads where an expert's RomanText analysis marks a phrase's end with "||" after a label, as the TAVERN encoders do at the end of each phrase.
 * RomanText also writes "||" before the new key of a pivot chord, so only analyses that use it for phrase ends are read this way.
 * Measures copied from others ("m9-12 = m5-8") are not read.
 */
import type { PhraseMark } from "./cadence-of-numerals.ts";

const MEASURE = /^m(\d+)[ab]?\s+(.*)$/;
const BEAT = /^b(\d+(?:\.\d+)?)$/;
const MARK = "||";

/** The places of the labels that a mark follows, in order. */
export function phraseMarksOf(text: string): readonly PhraseMark[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const measure = MEASURE.exec(line.trim());
    if (measure === null) return [];
    let beat = 1;
    let labelBeat: number | undefined;
    const marks: PhraseMark[] = [];
    for (const token of (measure[2] ?? "").split(/\s+/)) {
      const beatToken = BEAT.exec(token);
      if (beatToken !== null) beat = Number(beatToken[1]);
      else if (token === MARK && labelBeat !== undefined)
        marks.push({ measure: Number(measure[1]), beat: labelBeat });
      else if (token !== "" && !token.endsWith(":") && !token.startsWith("|"))
        labelBeat = beat;
    }
    return marks;
  });
}
