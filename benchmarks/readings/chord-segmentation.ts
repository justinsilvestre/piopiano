/**
 * How the preferred chords divide the music into chords, against how each expert divides it: Micchi et al.'s over- and under-segmentation
 * (see `segmentation-score.ts`), for the preferred chord at each event as it is heard and in hindsight, and for the other expert where there is one.
 * A change of chord is counted as the benchmark compares chords: by root and triad quality, a seventh chord as its triad,
 * a tonic six-four as the dominant it belongs to, and a change of bass under the same chord not counted.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { likeliestWayOfHearing } from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import type { ExpertChord } from "../references/chord-of-numeral.ts";
import type { PlacedLabel } from "../references/place-labels.ts";
import { type Heard, heardAt } from "./heard-at.ts";
import { TRIAD_OF } from "./same-reading.ts";
import {
  type Segment,
  type SegmentationScore,
  segmentationScoreOf,
  segmentsOf,
} from "./segmentation-score.ts";

/** Against one expert: the preferred chords at the time and in hindsight, and the other expert's chords, each as the estimate. */
export type ExpertSegmentation = Readonly<{
  expert: string;
  atTheTime: SegmentationScore;
  hindsight: SegmentationScore;
  otherExpert: SegmentationScore | undefined;
}>;

/** What the preferred way of hearing takes at each event, as each event is heard and after the whole passage, by the events' onsets. */
export type PreferredChords = Readonly<{
  atTheTime: readonly Heard[];
  hindsight: readonly Heard[];
  onsets: readonly number[];
  end: number;
}>;

const NO_CHORD = "none";

/** Each expert's labels scored as the reference, over the time from the expert's first label to the end of the passage. */
export function chordSegmentationOf(
  experts: readonly Readonly<{
    name: string;
    labels: readonly PlacedLabel[];
  }>[],
  preferred: PreferredChords,
): readonly ExpertSegmentation[] {
  const { onsets, end } = preferred;
  const atTheTime = heardStretchesOf(preferred.atTheTime, onsets, end);
  const hindsight = heardStretchesOf(preferred.hindsight, onsets, end);
  return experts.map((expert, index) => {
    const other = experts.length === 2 ? experts[1 - index] : undefined;
    const span = { start: expert.labels[0]?.onset ?? end, end };
    const reference = segmentsOf(labelStretchesOf(expert.labels), span);
    const scored = (stretches: readonly Segment[]) =>
      segmentationScoreOf(reference, segmentsOf(stretches, span));
    return {
      expert: expert.name,
      atTheTime: scored(atTheTime),
      hindsight: scored(hindsight),
      otherExpert: other && scored(labelStretchesOf(other.labels)),
    };
  });
}

/** What the likeliest way of hearing takes at each event: in the event's own snapshot, and in the last one. */
export function preferredChordsOf(
  snapshots: readonly Pick<Snapshot, "hypotheses" | "rankings">[],
  onsets: readonly number[],
  end: number,
): PreferredChords {
  const heardIn = (
    snapshot: Pick<Snapshot, "hypotheses" | "rankings"> | undefined,
  ) => {
    const way = likeliestWayOfHearing(snapshot?.rankings ?? {});
    return (event: number) =>
      heardAt(snapshot?.hypotheses ?? new Map(), way, event);
  };
  const inHindsight = heardIn(snapshots.at(-1));
  return {
    atTheTime: onsets.map((_, event) => heardIn(snapshots[event])(event)),
    hindsight: onsets.map((_, event) => inHindsight(event)),
    onsets,
    end,
  };
}

/** Each event's chord from its onset to the next event's, the last event's to the end. */
export function heardStretchesOf(
  heardByEvent: readonly Heard[],
  onsets: readonly number[],
  end: number,
): readonly Segment[] {
  return heardByEvent.map((heard, event) => ({
    start: onsets[event] ?? end,
    end: onsets[event + 1] ?? end,
    chord: chordOfHeard(heard),
  }));
}

export function labelStretchesOf(
  labels: readonly PlacedLabel[],
): readonly Segment[] {
  return labels.map((label) => ({
    start: label.onset,
    end: label.end,
    chord: chordOfLabel(label),
  }));
}

/** The heard chord by root and triad quality, a tonic six-four in the heard key named as its dominant. */
export function chordOfHeard({ key, chord, inversion }: Heard): string {
  if (chord === undefined) return NO_CHORD;
  const triad = TRIAD_OF[chord.quality];
  const isSixFour = inversion === 2 && (triad === "Major" || triad === "Minor");
  return nameOf(pitchClassOf(chord.root), triad, isSixFour ? key : undefined);
}

/** The expert's chord by root and triad quality, a tonic six-four triad in the label's key named as its dominant. */
export function chordOfLabel({
  key,
  chord,
}: Pick<PlacedLabel, "key"> &
  Readonly<{ chord: ExpertChord | undefined }>): string {
  if (chord === undefined) return NO_CHORD;
  const isSixFour = chord.inversion === 2 && chord.hasSeventh === false;
  return nameOf(
    pitchClassOf(chord.root),
    chord.quality,
    isSixFour ? key : undefined,
  );
}

/** The chord's name, or its dominant's where it is a six-four on the tonic of the key given. */
function nameOf(root: number, quality: string, sixFourIn: Key | undefined) {
  return sixFourIn !== undefined && root === pitchClassOf(sixFourIn.tonic)
    ? `${(root + 7) % 12} Major`
    : `${root} ${quality}`;
}
