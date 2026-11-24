/**
 * Compares two experts' analyses of one piece span by span: the timeline is cut at every label boundary of either,
 * and each span is judged by key, root, root and triad quality, and inversion, with the time of each disagreement sorted by kind.
 */
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { isSameKey } from "../readings/same-reading.ts";
import type { ExpertChord } from "../references/chord-of-numeral.ts";
import {
  measureAt,
  type TimedLabel,
  type Timeline,
} from "../references/roman-text-timeline.ts";

/**
 * Why two readings of a span differ: the same chord in different keys; one analyst dividing a span the other holds as one chord;
 * a cadential six-four written as a tonic six-four by one and as the dominant by the other; or a different root or quality.
 */
export type Disagreement =
  | "KeyOnly"
  | "Subdivision"
  | "CadentialSixFour"
  | "Other";

/** A stretch of time over which neither analysis changes label, with the measure of the first analysis it falls in. */
export type ComparedSpan = Readonly<{
  start: number;
  end: number;
  measure: number;
  first: TimedLabel;
  second: TimedLabel;
  key: boolean;
  root: boolean;
  chord: boolean;
  inversion: boolean | undefined;
  disagreement: Disagreement | undefined;
}>;

const TOLERANCE = 1e-9;

/** The spans over which both analyses have a label whose chord can be read, from where both have begun to where either ends. */
export function comparedSpansOf(
  first: Timeline,
  second: Timeline,
): readonly ComparedSpan[] {
  const begin = Math.max(startOf(first), startOf(second));
  const finish = Math.min(endOf(first), endOf(second));
  const cuts = [
    ...new Set(
      [first, second].flatMap((timeline) =>
        timeline.labels.flatMap((label) => [label.start, label.end]),
      ),
    ),
  ]
    .filter((time) => time >= begin && time <= finish)
    .sort((one, other) => one - other);
  return cuts.slice(0, -1).flatMap((start, index) => {
    const end = cuts[index + 1] ?? start;
    const one = labelAt(first, start);
    const other = labelAt(second, start);
    if (end - start < TOLERANCE || !one?.chord || !other?.chord) return [];
    const timelines = { first, second };
    return [spanOf({ start, end, one, other }, timelines)];
  });
}

function spanOf(
  {
    start,
    end,
    one,
    other,
  }: Readonly<{
    start: number;
    end: number;
    one: TimedLabel;
    other: TimedLabel;
  }>,
  timelines: Readonly<{ first: Timeline; second: Timeline }>,
): ComparedSpan {
  const key = isSameKey(one.key, other.key);
  const root = isSameRoot(one.chord, other.chord);
  const chord = isSameTriad(one.chord, other.chord);
  const inversions = [one.chord?.inversion, other.chord?.inversion];
  return {
    start,
    end,
    measure: measureAt(timelines.first, start),
    first: one,
    second: other,
    key,
    root,
    chord,
    inversion: inversions.includes(undefined)
      ? undefined
      : inversions[0] === inversions[1],
    disagreement: disagreementOf({ key, chord, one, other }, timelines),
  };
}

function disagreementOf(
  {
    key,
    chord,
    one,
    other,
  }: Readonly<{
    key: boolean;
    chord: boolean;
    one: TimedLabel;
    other: TimedLabel;
  }>,
  { first, second }: Readonly<{ first: Timeline; second: Timeline }>,
): Disagreement | undefined {
  if (chord) return key ? undefined : "KeyOnly";
  if (isCadentialSixFourAgainstDominant(one, other)) return "CadentialSixFour";
  if (
    holdsWhileDivided(one, other, second) ||
    holdsWhileDivided(other, one, first)
  )
    return "Subdivision";
  return "Other";
}

/**
 * Whether one label is the tonic triad of its key in second inversion, as I⁶₄ and Cad⁶₄ are, and the other a major chord on its bass,
 * as V is: two ways of writing the cadential six-four.
 */
export function isCadentialSixFourAgainstDominant(
  one: Pick<TimedLabel, "key" | "chord">,
  other: Pick<TimedLabel, "key" | "chord">,
): boolean {
  const isSixFourUnder = (
    sixFour: Pick<TimedLabel, "key" | "chord">,
    dominant: Pick<TimedLabel, "key" | "chord">,
  ) =>
    sixFour.chord?.inversion === 2 &&
    sixFour.chord.hasSeventh === false &&
    pitchClassOf(sixFour.chord.root) === pitchClassOf(sixFour.key.tonic) &&
    dominant.chord?.quality === "Major" &&
    pitchClassOf(dominant.chord.root) ===
      (pitchClassOf(sixFour.chord.root) + 7) % 12;
  return isSixFourUnder(one, other) || isSixFourUnder(other, one);
}

/**
 * Whether the held label spans more than the other analyst's label at this point, and the other analyst names the held chord
 * somewhere within the held label's span: the other analyst divides the span into the held chord and passing chords.
 */
function holdsWhileDivided(
  held: TimedLabel,
  dividing: TimedLabel,
  dividingTimeline: Timeline,
): boolean {
  const isInside =
    dividing.start >= held.start - TOLERANCE &&
    dividing.end <= held.end + TOLERANCE &&
    dividing.end - dividing.start < held.end - held.start - TOLERANCE;
  return (
    isInside &&
    dividingTimeline.labels.some(
      (label) =>
        label.start < held.end - TOLERANCE &&
        label.end > held.start + TOLERANCE &&
        isSameTriad(label.chord, held.chord),
    )
  );
}

function labelAt(timeline: Timeline, time: number): TimedLabel | undefined {
  return timeline.labels.find(
    (label) => label.start <= time + TOLERANCE && time < label.end - TOLERANCE,
  );
}

function isSameRoot(one?: ExpertChord, other?: ExpertChord): boolean {
  return (
    one !== undefined &&
    other !== undefined &&
    pitchClassOf(one.root) === pitchClassOf(other.root)
  );
}

/** Whether the chords have the same root and triad quality, a seventh chord agreeing with its triad. */
export function isSameTriad(one?: ExpertChord, other?: ExpertChord): boolean {
  return isSameRoot(one, other) && one?.quality === other?.quality;
}

const startOf = (timeline: Timeline) => timeline.labels[0]?.start ?? 0;

const endOf = (timeline: Timeline) => timeline.labels.at(-1)?.end ?? 0;
