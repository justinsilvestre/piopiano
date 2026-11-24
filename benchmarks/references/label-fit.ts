/**
 * Checks that an expert's analysis lines up with the score's measures, without judging the engine: the share of the labels' time
 * during which the notes sounding include at least two tones of the chord labelled, or its root where the label lasts less than a beat,
 * as the analysis stands and with every label moved a measure earlier or later.
 */
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Step } from "#state/score/step.ts";
import { stretchesOf } from "../readings/time-agreement.ts";
import type { ExpertChord, TriadQuality } from "./chord-of-numeral.ts";
import {
  type MeasureSpan,
  type PlacedLabel,
  placeLabels,
} from "./place-labels.ts";
import type { RomanText } from "./read-roman-text.ts";

/** The share of time that fits as the labels stand, and the better share of the two moved by a measure. */
export type Alignment = Readonly<{ fit: number; shifted: number }>;

const INTERVALS: Readonly<Record<TriadQuality, readonly number[]>> = {
  Major: [0, 4, 7],
  Minor: [0, 3, 7],
  Diminished: [0, 3, 6],
  Augmented: [0, 4, 8],
  ItalianSixth: [0, 4, 10],
  FrenchSixth: [0, 4, 6, 10],
  GermanSixth: [0, 4, 7, 10],
};

const TOLERANCE = 1e-6;

/** Below this share, the analysis is taken not to fit the score. The 54 Mozart movements of the corpus, whose scores and analyses agree, fit for 37% to 80% of their time. */
const LOWEST_FIT = 0.3;

/** The analysis as it stands must fit this many times better than moved by a measure. Those Mozart movements fit 1.5 to 4.4 times better. */
const CLEAR_RATIO = 1.3;

/** Whether the analysis fits the score clearly better as it stands than moved by a measure, and fits it at all. */
export function isClearlyAligned(alignment: Alignment): boolean {
  return (
    alignment.fit >= LOWEST_FIT &&
    alignment.fit >= alignment.shifted * CLEAR_RATIO
  );
}

export function alignmentOf(
  romanText: RomanText,
  spans: ReadonlyMap<number, MeasureSpan>,
  steps: readonly Step[],
): Alignment {
  const fitMoved = (shift: number) => {
    const labels = romanText.labels.map((label) => ({
      ...label,
      measure: label.measure + shift,
    }));
    return fitOf(placeLabels({ ...romanText, labels }, spans), steps);
  };
  return { fit: fitMoved(0), shifted: Math.max(fitMoved(-1), fitMoved(1)) };
}

function fitOf(labels: readonly PlacedLabel[], steps: readonly Step[]) {
  const onsets = steps.map((step) => step.timestamp);
  const sounding = soundingByEvent(steps);
  let fitting = 0;
  let time = 0;
  for (const label of labels) {
    if (label.chord === undefined) continue;
    const isShort = label.end - label.onset < beatAt(label, steps) - TOLERANCE;
    for (const { event, length } of stretchesOf(label, onsets)) {
      time += length;
      if (isHeard(label.chord, sounding[event], isShort)) fitting += length;
    }
  }
  return time === 0 ? 0 : fitting / time;
}

/** The pitch classes sounding at each event: those struck there, and those struck earlier and still held. */
function soundingByEvent(
  steps: readonly Step[],
): readonly ReadonlySet<number>[] {
  let held: readonly Readonly<{ end: number; pitchClass: number }>[] = [];
  return steps.map((step) => {
    const struck = step.notes.map((each) => ({
      end: step.timestamp + each.durationWholeNotes,
      pitchClass: each.midi % 12,
    }));
    held = [...held, ...struck].filter(
      (each) => each.end > step.timestamp + TOLERANCE,
    );
    return new Set([...held, ...struck].map((each) => each.pitchClass));
  });
}

/** Whether the pitch classes sounding hold two tones of the chord, or its root where only the root is asked for. */
function isHeard(
  chord: ExpertChord,
  sounding: ReadonlySet<number> | undefined,
  isRootEnough: boolean,
): boolean {
  if (sounding === undefined) return false;
  const root = pitchClassOf(chord.root);
  if (isRootEnough) return sounding.has(root);
  const tones = INTERVALS[chord.quality].map((each) => (root + each) % 12);
  return tones.filter((tone) => sounding.has(tone)).length >= 2;
}

/** The length of a beat in the score where the label begins, or a quarter note where no step is found. */
function beatAt(label: PlacedLabel, steps: readonly Step[]): number {
  const step = steps
    .filter((each) => each.timestamp <= label.onset + TOLERANCE)
    .at(-1);
  return step?.beatLength ?? 0.25;
}
