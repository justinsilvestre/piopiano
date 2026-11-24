/**
 * How the chord time in which the experts' chord is never offered divides into two parts, as a diagnostic.
 * It is not credit: exact timing stays the score, and nothing here changes any other figure.
 * A never-offered stretch is either one where the experts' chord is offered nearby, or one where the engine has a different chord altogether.
 */

/** A stretch of the piece, in whole notes. */
export type TimeSpan = Readonly<{ onset: number; end: number }>;

/** The places and the time, in whole notes, of one part of the never-offered chord time. */
export type SplitPart = Readonly<{ places: number; time: number }>;

/** The part where the experts' chord is offered nearby, and the part where the engine has a different chord altogether. */
export type NeverOfferedSplit = Readonly<{
  nearby: SplitPart;
  elsewhere: SplitPart;
}>;

const TOLERANCE = 1e-9;

/**
 * Whether the stretch lies within a beat of the start or end of the experts' label it falls in,
 * and the engine offers the experts' chord somewhere within a beat of the stretch, inside the label or next to it.
 * `offered` holds the spans where the engine offers the chord, at the time or in hindsight.
 */
export function isOfferedNearby(
  stretch: TimeSpan,
  label: TimeSpan,
  beat: number,
  offered: readonly TimeSpan[],
): boolean {
  const isNearChange =
    stretch.onset - label.onset <= beat + TOLERANCE ||
    label.end - stretch.end <= beat + TOLERANCE;
  const reach = { onset: stretch.onset - beat, end: stretch.end + beat };
  return isNearChange && offered.some((span) => overlaps(span, reach));
}

const overlaps = (one: TimeSpan, other: TimeSpan) =>
  one.onset < other.end - TOLERANCE && other.onset < one.end - TOLERANCE;

export function summedSplits(
  all: readonly NeverOfferedSplit[],
): NeverOfferedSplit {
  const sum = (part: keyof NeverOfferedSplit): SplitPart => ({
    places: all.reduce((total, each) => total + each[part].places, 0),
    time: all.reduce((total, each) => total + each[part].time, 0),
  });
  return { nearby: sum("nearby"), elsewhere: sum("elsewhere") };
}
