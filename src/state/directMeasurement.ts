/**
 * A hand's measurements worked out directly from all the steps of an excerpt, with the measuring functions that work on steps,
 * for checking the measurements that are combined from the parts of each measure.
 */
import { groupWhile, maximum, minimum, unique } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Key } from "#state/score/key.ts";
import type { Note, Step } from "#state/score/step.ts";
import * as DetectPitch from "#state/sightReading/detectPitch.ts";
import * as Fingerprint from "#state/sightReading/fingerprint.ts";
import * as HandTexture from "#state/sightReading/handTexture.ts";
import type { HandFit } from "#state/sightReading/level.ts";
import * as Melody from "#state/sightReading/melody.ts";
import * as PhraseEdges from "#state/sightReading/phraseEdges.ts";
import * as Phrasing from "#state/sightReading/phrasing.ts";

/** What a hand's measurements take from the excerpt as a whole. */
export type Setting = Readonly<{
  notesPerMeasure: number;
  hasPickup: boolean;
  tiedIn: readonly Hand[];
  leadsOn: readonly Hand[];
}>;

export function handFit(
  setting: Setting,
  key: Key | undefined,
  hand: Hand,
  steps: readonly Step[],
): HandFit | undefined {
  const range = rangeOf(hand, steps);
  if (range === undefined) return undefined;
  const [low, high] = range;
  return measureWithin(
    setting,
    Phrasing.tonalityOf(key, steps[0]?.keySignature.fifths ?? 0),
    high - low,
    hand,
    steps,
  );
}

function measureWithin(
  setting: Setting,
  tonality: Phrasing.Tonality,
  span: number,
  hand: Hand,
  steps: readonly Step[],
): HandFit {
  const own = steps.map((step) => ({
    ...step,
    notes: step.notes.filter((note) => note.hand === hand),
  }));
  return {
    span,
    longestLeap: longestLeap(hand, steps),
    notesPerMeasure:
      (setting.notesPerMeasure * own.flatMap(struck).length) /
      Math.max(1, steps.flatMap(struck).length),
    legerLines: DetectPitch.mostLegerLines(own),
    isInUsualClef: steps.every((step) => isInUsualClef(hand, step)),
    distinctPitches: new Set(own.flatMap(struck).map((note) => note.midi)).size,
    repeatedMeasures: repeatedMeasures(own),
    busiestHalfNote: HandTexture.busiestHalfNote([hand], steps),
    shortestValue: HandTexture.shortestValue(hand, steps),
    offBeatAlone: HandTexture.offBeatAlone(hand, steps),
    movesWhileHolding: HandTexture.movesWhileHolding(hand, steps),
    restShare: Phrasing.restShare(hand, steps),
    silentDownbeats: Phrasing.silentDownbeats(setting.hasPickup, hand, steps),
    endsOnChromatic: Phrasing.endsOnChromatic(tonality, hand, steps),
    endsOnLeadingNote: Phrasing.endsOnLeadingNote(tonality, hand, steps),
    stepwiseShare: Melody.stepwiseShare(hand, steps),
    commonestFigure: Melody.commonestFigure(hand, steps),
    leadingRest: PhraseEdges.leadingRest(setting.hasPickup, hand, steps),
    startsOnTail:
      PhraseEdges.startsOnTail(setting.hasPickup, hand, steps) ||
      setting.tiedIn.includes(hand),
    endsOnPickup:
      PhraseEdges.endsOnPickup(hand, steps) || setting.leadsOn.includes(hand),
    endsMidRun: PhraseEdges.endsMidRun(hand, steps),
    measurePrints: measurePrints(own),
  };
}

/** The lowest and highest MIDI numbers a hand plays in some steps, or nothing when it plays none. */
export function rangeOf(
  hand: Hand,
  steps: readonly Step[],
): readonly [number, number] | undefined {
  const midis = steps.flatMap((step) =>
    step.notes.filter((note) => note.hand === hand).map((note) => note.midi),
  );
  return outer(midis);
}

/** The largest move between consecutive chords in a hand, measured on whichever of the top or bottom notes moves further. */
export function longestLeap(hand: Hand, steps: readonly Step[]): number {
  const outerNotes: (readonly [number, number])[] = [];
  for (const step of steps) {
    const found = outer(
      struck(step)
        .filter((note) => note.hand === hand)
        .map((note) => note.midi),
    );
    if (found !== undefined) outerNotes.push(found);
  }
  const leaps: number[] = [];
  for (let index = 1; index < outerNotes.length; index++) {
    const [lowA, highA] = outerNotes[index - 1] as readonly [number, number];
    const [lowB, highB] = outerNotes[index] as readonly [number, number];
    leaps.push(Math.max(Math.abs(lowB - lowA), Math.abs(highB - highA)));
  }
  return maximum(leaps) ?? 0;
}

function outer(
  midis: readonly number[],
): readonly [number, number] | undefined {
  const low = minimum(midis);
  const high = maximum(midis);
  return low === undefined || high === undefined ? undefined : [low, high];
}

/** The most notes a hand holds down at once: those it strikes at a step together with those it struck earlier that still sound. */
export function mostHeld(hand: Hand, steps: readonly Step[]): number {
  let held: readonly (readonly [number, number])[] = [];
  let most = 0;
  for (const step of steps) {
    held = holdAt(hand, step, held);
    most = Math.max(most, held.length);
  }
  return most;
}

function holdAt(
  hand: Hand,
  step: Step,
  held: readonly (readonly [number, number])[],
): readonly (readonly [number, number])[] {
  const striking = step.notes
    .filter((note) => note.hand === hand && !note.tiedFromPrevious)
    .map(
      (note) =>
        [step.timestamp, step.timestamp + note.durationWholeNotes] as const,
    );
  return [
    ...striking,
    ...held.filter(
      ([start, end]) =>
        start <= step.timestamp && end > step.timestamp + 1.0e-6,
    ),
  ];
}

function isInUsualClef(hand: Hand, step: Step): boolean {
  return hand === "RightHand"
    ? step.clefs.upper === "Treble"
    : step.clefs.lower === "Bass";
}

function repeatedMeasures(steps: readonly Step[]): number {
  const contents = byMeasure(steps)
    .map((measure) => measure.flatMap(contentOf))
    .filter((content) => content.length > 0);
  return contents.length - unique(contents).length;
}

function contentOf(step: Step): (readonly [number, number, number])[] {
  return struck(step).map(
    (note) =>
      [
        step.timestamp - step.measureStart,
        note.midi,
        note.durationWholeNotes,
      ] as const,
  );
}

function measurePrints(steps: readonly Step[]): number[] {
  const first = steps.flatMap((step) => step.notes)[0];
  if (first === undefined) return [];
  return byMeasure(steps).map((measure) =>
    Fingerprint.measurePrint(first.midi, Fingerprint.ofMeasure(measure)),
  );
}

function byMeasure(steps: readonly Step[]): (readonly Step[])[] {
  return groupWhile((a, b) => a.measureStart === b.measureStart, steps).map(
    ([first, rest]) => [first, ...rest],
  );
}

function struck(step: Step): Note[] {
  return step.notes.filter((note) => !note.tiedFromPrevious);
}
