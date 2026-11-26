/**
 * The chords offered behind others (see `chordsBehind.ts`) whose span holds notes that no chord the analysis hears of its own covers.
 * Temperley's model divides the whole piece into chord-spans and labels each one with a root (*Cognition*, p. 147),
 * so a stretch where no chord is heard is a gap in the analysis, and a chord a rule already hears over its notes is a reading of it.
 */
import {
  type ChordHypothesis,
  type Hypothesis,
  isLive,
  isOfferedBehind,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { struckAt } from "#state/harmonicAnalysis/engine/layers/chords/chordJudge.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { type Chord, chordId } from "#state/harmonicAnalysis/patterns/chord.ts";

/**
 * A chord offered behind others over a gap, the first event of its span where the gap holds notes,
 * and where the gap ends: the next event a chord of the analysis's own covers, or the copy's end.
 */
export type CopyOverGap = Readonly<{
  copy: ChordHypothesis;
  gapStart: number;
  gapEnd: number;
}>;

/**
 * The chords offered behind others whose span has ended, beginning at the event given or later and ending by the latest,
 * whose span holds an event where a note is struck and no live chord of its own sounds, other than one opened over such a gap,
 * so that every copy over the same gap is weighed against the others.
 */
export function copiesOverGaps(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  from: number,
): readonly CopyOverGap[] {
  const latest = heard.eventIndex;
  const chords = [...hypotheses.values()].flatMap((each) =>
    each.kind === "Chord" && isLive(each) ? [each] : [],
  );
  const copies = chords.filter(
    (each) =>
      isOfferedBehind(each) &&
      each.status === "Ended" &&
      each.start >= from &&
      (each.end ?? Number.POSITIVE_INFINITY) <= latest,
  );
  if (copies.length === 0) return [];
  const isCovered = coverage(chords, from, latest);
  return copies.flatMap((copy) => {
    const end = copy.end ?? latest;
    let gapStart = copy.start;
    while (
      gapStart < end &&
      (isCovered(gapStart) || struckAt(heard, gapStart).length === 0)
    )
      gapStart++;
    if (gapStart >= end) return [];
    let gapEnd = gapStart + 1;
    while (gapEnd < end && !isCovered(gapEnd)) gapEnd++;
    return [{ copy, gapStart, gapEnd }];
  });
}

const OVER_GAP = ":overGap";

/** The id of the chord opened over a gap from the event given. */
export function gapReadingIdOf(chord: Chord, start: number): string {
  return `chord:${start}:${chordId(chord)}${OVER_GAP}`;
}

/** Whether the chord was opened over a gap, or is such a chord read as ending where another begins, which keeps its id's ending. */
function isGapReading(chord: ChordHypothesis): boolean {
  return chord.id.endsWith(OVER_GAP);
}

/** Whether a live chord of its own, other than one opened over a gap, sounds at each event from the first given up to the latest. */
function coverage(
  chords: readonly ChordHypothesis[],
  from: number,
  latest: number,
): (event: number) => boolean {
  const covered = new Uint8Array(latest - from + 1);
  for (const chord of chords) {
    if (isOfferedBehind(chord) || isGapReading(chord)) continue;
    const end = Math.min(chord.end ?? latest + 1, latest + 1);
    for (let event = Math.max(chord.start, from); event < end; event++)
      covered[event - from] = 1;
  }
  return (event) => covered[event - from] === 1;
}
