/** Finds the evidence for each span's key: the scale its notes fit, the key signature, and the chords' roles in the key. */
import {
  type Context,
  notesOf,
  segmentOf,
} from "#state/harmonicAnalysis/engine/context.ts";
import {
  eventOf,
  nextInLine,
} from "#state/harmonicAnalysis/observations/heard.ts";
import { noteAt, placeOf } from "#state/harmonicAnalysis/observations/place.ts";
import { segmentNumeral } from "#state/harmonicAnalysis/patterns/cadence.ts";
import { symbolOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  hasSignature,
  isInScale,
  isRaisedSeventh,
  isRaisedSixth,
  keyId,
  keyName,
  keySignature,
  majorKey,
  minorKey,
  modulation,
} from "#state/harmonicAnalysis/patterns/key.ts";
import {
  diatonicChord,
  isDominantOfKey,
  isTonic,
  secondaryDominant,
} from "#state/harmonicAnalysis/patterns/numeral.ts";
import type { Sink } from "#state/harmonicAnalysis/patterns/pattern.ts";
import { weights } from "#state/harmonicAnalysis/patterns/weights.ts";

/** Finds the evidence about the key of one span: notes outside its scale, and a change of key where it begins. */
export function detectKeys(context: Context, index: number, sink: Sink): void {
  const segment = context.interpretation.segments[index];
  if (segment === undefined) return;
  const key = segment.key;
  for (const note of notesOf(context, index)) {
    if (isInScale(key, note.pitchClass) && !isRaisedSixth(key, note.pitchClass))
      continue;
    sink.add(
      {
        key: `scale:${note.id}`,
        pattern: key.mode === "Major" ? majorKey : minorKey,
        rule: "ScaleMembership",
        amount: weights.outOfScale,
      },
      () =>
        `${noteAt(note, context.heard.events)} is not in the scale of ${keyName(key)}.`.replace(
          /^t/,
          "T",
        ),
    );
  }
  {
    const before = context.interpretation.segments[index - 1];
    if (before !== undefined && keyId(before.key) === keyId(segment.key))
      return;
    const event = eventOf(context.heard, segment.start);
    const where = event === undefined ? "" : ` in ${placeOf(event)}`;
    if (before !== undefined)
      sink.add(
        {
          key: `modulation:${segment.start}`,
          pattern: modulation,
          rule: "Modulation",
          amount: weights.keyChange,
        },
        () => `The key changes to ${keyName(segment.key)}${where}.`,
      );
    const numeral = segmentNumeral(context, index);
    if (numeral !== undefined && isTonic(numeral))
      sink.add(
        {
          key: `tonic-opens:${segment.start}`,
          pattern: majorKey,
          rule: "ChordInKey",
          amount: weights.tonicOpensKey,
        },
        () => `${keyName(segment.key)} begins with its tonic chord.`,
      );
  }
}

/** Finds the chord's role in the key of one span, and whether it follows on from the span before as tonic follows dominant. */
export function detectNumerals(
  context: Context,
  index: number,
  sink: Sink,
): void {
  const segment = context.interpretation.segments[index];
  if (segment === undefined) return;
  {
    const numeral = segmentNumeral(context, index);
    const chord = symbolOf(segment.chord);
    const key = keyName(segment.key);
    sink.add(
      {
        key: `numeral:${segment.start}`,
        pattern:
          numeral?.kind === "Applied" ? secondaryDominant : diatonicChord,
        rule: "ChordInKey",
        amount:
          numeral === undefined
            ? weights.noNumeral
            : numeral.kind === "Diatonic"
              ? weights.diatonicChord
              : weights.appliedChord,
      },
      () =>
        numeral === undefined
          ? `${chord} has no role in ${key}.`
          : numeral.kind === "Diatonic"
            ? `${chord} is ${numeral.text}, a chord of ${key}.`
            : `${chord} is ${numeral.text} in ${key}, borrowing a note from outside the key.`,
    );
    const before = context.interpretation.segments[index - 1];
    const approach = segmentNumeral(context, index - 1);
    if (before === undefined || approach === undefined || numeral === undefined)
      return;
    if (
      keyId(before.key) === keyId(segment.key) &&
      isDominantOfKey(approach) &&
      isTonic(numeral)
    )
      sink.add(
        {
          key: `progression:${segment.start}`,
          pattern: diatonicChord,
          rule: "DominantToTonic",
          amount: weights.dominantToTonic,
        },
        () =>
          `${approach.text} moves to ${numeral.text}, dominant to tonic, in ${key}.`,
      );
  }
}

/** Takes back the cost of a minor key's raised sixth wherever it rises by step to the raised seventh, as in the melodic minor scale. */
export function detectMelodicMinor(context: Context, sink: Sink): void {
  for (const note of context.heard.notes) {
    const key = segmentOf(context, note)?.key;
    if (key === undefined || !isRaisedSixth(key, note.pitchClass)) continue;
    const next = nextInLine(context.heard, note);
    if (
      next === undefined ||
      next.midi - note.midi !== 2 ||
      !isRaisedSeventh(key, next.pitchClass)
    )
      continue;
    sink.add(
      {
        key: `melodic-minor:${note.id}`,
        pattern: minorKey,
        rule: "ScaleMembership",
        amount: -weights.outOfScale,
      },
      () =>
        `${noteAt(note, context.heard.events)} rises to the raised seventh, as the melodic minor scale does.`.replace(
          /^t/,
          "T",
        ),
    );
  }
}

export function detectSignature(context: Context, sink: Sink): void {
  const first = context.interpretation.segments[0];
  const signature = context.heard.events[0]?.keySignature;
  if (first === undefined || signature === undefined) return;
  const matches = hasSignature(first.key, signature);
  sink.add(
    {
      key: "signature",
      pattern: keySignature,
      rule: "KeySignature",
      amount: matches ? weights.signatureMatch : weights.signatureMismatch,
    },
    () =>
      matches
        ? `${keyName(first.key)} has the key signature the score shows.`
        : `${keyName(first.key)} has a different key signature from the score's.`,
  );
}
