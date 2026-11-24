import {
  subtractedSpans,
  type TimeSpan,
} from "#state/page/harmonicAnalysis/timeSpans.ts";

/** Times are multiples of small note values, so a stretch shorter than this is no stretch at all. */
const TOLERANCE = 1 / 1024;

/** The stretches of the music heard that no chord's bar covers, where the chords row has no chord to show. */
export function chordlessSpans(
  chords: readonly TimeSpan[],
  heard: TimeSpan,
): readonly TimeSpan[] {
  return subtractedSpans(heard, chords).filter(
    (span) => span.end - span.start > TOLERANCE,
  );
}
