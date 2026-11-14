/** Finds how well each span's chord accounts for the notes of the span. */
import {
  bassOf,
  type Context,
  isChordTone,
  isClosed,
  notesOf,
} from "#state/harmonicAnalysis/engine/context.ts";
import {
  eventOf,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import {
  nameOf,
  pitchClassOf,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import { placeOf } from "#state/harmonicAnalysis/observations/place.ts";
import {
  entryOf,
  isSeventhChord,
  pitchClassesOf,
  wordsFor,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Sink } from "#state/harmonicAnalysis/patterns/pattern.ts";
import { weights } from "#state/harmonicAnalysis/patterns/weights.ts";

/** Below this metric weight, an onset falls between the beats. */
const BEAT_WEIGHT = 3;

/** Finds how well the chord of one span accounts for its notes. */
export function detectHarmony(
  context: Context,
  index: number,
  sink: Sink,
): void {
  const segment = context.interpretation.segments[index];
  if (segment === undefined) return;
  {
    const pattern = entryOf(segment.chord.quality);
    const chord = wordsFor(segment.chord);
    const notes = notesOf(context, index);
    const chordTones = notes.filter((note) => isChordTone(context, note));
    const amount =
      chordTones.reduce(
        (sum, note) => sum + salienceOf(context, note.eventIndex),
        0,
      ) * weights.chordTone;
    const event = eventOf(context.heard, segment.start);
    const where = event === undefined ? "" : ` from ${placeOf(event)}`;
    sink.add(
      {
        key: `chord-tones:${segment.start}`,
        pattern,
        rule: "TriadOutlined",
        amount,
      },
      () =>
        `${chordTones.length} of the ${notes.length} notes${where} belong to the ${chord}.`,
    );
    const bass = bassOf(context, index);
    if (
      bass !== undefined &&
      bass.pitchClass === pitchClassOf(segment.chord.root)
    )
      sink.add(
        {
          key: `root-in-bass:${segment.start}`,
          pattern,
          rule: "BassSupport",
          amount: weights.rootInBass,
        },
        () =>
          `The bass note ${nameOf(bass.spelling)} is the root of the ${chord}.`,
      );
    if (isSeventhChord(segment.chord))
      sink.add(
        {
          key: `seventh:${segment.start}`,
          pattern,
          rule: "TriadOutlined",
          amount: weights.seventhChord,
        },
        () =>
          `A seventh chord is a fuller explanation than a triad, so it needs more evidence.`,
      );
    detectCompleteness(context, index, sink);
    if (index > 0) detectBoundary(context, index, sink);
  }
}

/** How much a chord tone counts, by how strongly the meter accents it: from half as much between beats to half again as much on the downbeat. */
function salienceOf(context: Context, eventIndex: number): number {
  const weight =
    eventOf(context.heard, eventIndex)?.metricWeight ?? BEAT_WEIGHT;
  return Math.min(1.5, Math.max(0.5, 1 + 0.25 * (weight - BEAT_WEIGHT)));
}

function detectCompleteness(context: Context, index: number, sink: Sink): void {
  const segment = context.interpretation.segments[index];
  if (segment === undefined || !isClosed(context, index)) return;
  const heard = new Set(
    [
      ...notesOf(context, index),
      ...soundingAt(context.heard, segment.start),
    ].map((note) => note.pitchClass),
  );
  const members = pitchClassesOf(segment.chord);
  const pattern = entryOf(segment.chord.quality);
  const chord = wordsFor(segment.chord);
  if (!heard.has(members[0] ?? -1))
    sink.add(
      {
        key: `root:${segment.start}`,
        pattern,
        rule: "TriadOutlined",
        amount: weights.missingRoot,
      },
      () => `The ${chord} is never heard with its root.`,
    );
  if (!heard.has(members[1] ?? -1))
    sink.add(
      {
        key: `complete:${segment.start}`,
        pattern,
        rule: "TriadOutlined",
        amount: weights.missingThird,
      },
      () => `The ${chord} is never heard with its third.`,
    );
  else if (members.every((member) => heard.has(member)))
    sink.add(
      {
        key: `complete:${segment.start}`,
        pattern,
        rule: "TriadOutlined",
        amount: weights.completeChord,
      },
      () => `Every note of the ${chord} is heard.`,
    );
}

function detectBoundary(context: Context, index: number, sink: Sink): void {
  const segment = context.interpretation.segments[index];
  const event =
    segment === undefined ? undefined : eventOf(context.heard, segment.start);
  if (segment === undefined || event === undefined) return;
  const isOffBeat = event.metricWeight < BEAT_WEIGHT;
  sink.add(
    {
      key: `new-harmony:${segment.start}`,
      pattern: entryOf(segment.chord.quality),
      rule: "Continuity",
      amount: weights.newHarmony + (isOffBeat ? weights.newHarmonyOffBeat : 0),
    },
    () =>
      isOffBeat
        ? `A new harmony begins between the beats, in ${placeOf(event)}.`
        : `A new harmony begins in ${placeOf(event)}, where one harmony could have gone on.`,
  );
}
