/**
 * Readings: the claims an interpretation makes that a user would recognize, such as "measures 1–2 are a C-major harmony".
 * The same reading can belong to many interpretations. Its id is the same in all of them, so that its support can be counted.
 */
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import {
  bassOf,
  type Context,
  isClosed,
  numeralOfSegment,
  segmentEnd,
  timeOfEvent,
} from "#state/harmonicAnalysis/engine/context.ts";
import { functionName } from "#state/harmonicAnalysis/engine/readingWords.ts";
import { eventOf } from "#state/harmonicAnalysis/observations/heard.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { noteAt } from "#state/harmonicAnalysis/observations/place.ts";
import {
  isPerfect,
  phraseStartEvent,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  chordId,
  symbolOf,
  wordsFor,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { embellishmentOf } from "#state/harmonicAnalysis/patterns/embellishment.ts";
import { keyId, keyName } from "#state/harmonicAnalysis/patterns/key.ts";

export type Reading = Readonly<{
  id: string;
  layer: Layer;
  label: string;
  claim: string;
  /** Where the reading lies, in whole notes from the start of the passage. A reading with no end is still going on. */
  start: number;
  end: number | undefined;
}>;

export function readingsOf(context: Context): readonly Reading[] {
  return [
    ...harmonicReadings(context),
    ...keyReadings(context),
    ...melodicReadings(context),
    ...cadenceReadings(context),
  ];
}

function harmonicReadings(context: Context): readonly Reading[] {
  return context.interpretation.segments.flatMap((segment, index) => {
    const span = spanOf(context, index);
    const bass = bassOf(context, index);
    const chord = wordsFor(segment.chord);
    const harmonyId = `harmony:${segment.start}:${chordId(segment.chord)}`;
    const numeral = numeralOfSegment(context, index);
    const harmony: Reading = {
      id: harmonyId,
      layer: "Harmony",
      label: symbolOf(segment.chord, bass?.spelling),
      claim: `The notes here form a ${chord}${bass === undefined || symbolOf(segment.chord, bass.spelling) === symbolOf(segment.chord) ? "" : `, with ${nameOf(bass.spelling)} in the bass`}.`,
      ...span,
    };
    if (numeral === undefined) return [harmony];
    return [
      harmony,
      {
        id: `function:${segment.start}:${chordId(segment.chord)}:${keyId(segment.key)}`,
        layer: "Function",
        label: `${nameOf(segment.key.tonic)}${segment.key.mode === "Minor" ? "m" : ""}: ${numeral.text}`,
        claim: `In ${keyName(segment.key)}, the ${chord} is ${numeral.text}, ${functionName(numeral)}.`,
        ...span,
      },
    ];
  });
}

function keyReadings(context: Context): readonly Reading[] {
  const segments = context.interpretation.segments;
  return segments.flatMap((segment, index) => {
    const before = segments[index - 1];
    if (before !== undefined && keyId(before.key) === keyId(segment.key))
      return [];
    const nextChange = segments.findIndex(
      (later, laterIndex) =>
        laterIndex > index && keyId(later.key) !== keyId(segment.key),
    );
    const start = timeOfEvent(context, segment.start) ?? 0;
    const end =
      nextChange < 0
        ? undefined
        : timeOfEvent(context, segments[nextChange]?.start ?? 0);
    return [
      {
        id: `key:${segment.start}:${keyId(segment.key)}`,
        layer: "Key" as const,
        label: keyName(segment.key),
        claim:
          before === undefined
            ? `The music is in ${keyName(segment.key)}.`
            : `The music changes key to ${keyName(segment.key)}.`,
        start,
        end,
      },
    ];
  });
}

function melodicReadings(context: Context): readonly Reading[] {
  return context.nonChordTones.flatMap((note) => {
    const embellishment = embellishmentOf(context, note);
    if (embellishment.kind !== "Passing" && embellishment.kind !== "Neighbor")
      return [];
    const isPassing = embellishment.kind === "Passing";
    const name = noteAt(note, context.heard.events);
    const role = isPassing
      ? `a passing tone between ${nameOf(embellishment.before.spelling)} and ${nameOf(embellishment.after.spelling)}`
      : `a neighbor tone of ${nameOf(embellishment.before.spelling)}`;
    const accent = embellishment.isAccented
      ? " It falls on a stronger beat than the note it moves to, so it is an accented one."
      : "";
    return [
      {
        id: `melody:${note.id}:${embellishment.kind}`,
        layer: "Melody" as const,
        label: isPassing ? "P" : "N",
        claim: `${name.charAt(0).toUpperCase()}${name.slice(1)} is ${role}.${accent}`,
        start: note.onset,
        end: note.end,
      },
    ];
  });
}

function cadenceReadings(context: Context): readonly Reading[] {
  return context.interpretation.cadences.flatMap((cadence) => {
    const index = context.interpretation.segments.findIndex(
      (segment) => segment.start === cadence.goalStart,
    );
    const goal = context.interpretation.segments[index];
    if (goal === undefined) return [];
    const key = keyName(goal.key);
    const isAuthentic = cadence.kind === "Authentic";
    const name = isAuthentic
      ? isPerfect(context, index)
        ? "Perfect authentic cadence"
        : "Imperfect authentic cadence"
      : "Half cadence";
    const span = spanOf(context, index);
    const phraseStart = phraseStartEvent(context, cadence);
    const firstMeasure =
      eventOf(context.heard, phraseStart)?.measureNumber ?? 1;
    const lastMeasure =
      eventOf(context.heard, cadence.goalStart)?.measureNumber ?? firstMeasure;
    return [
      {
        id: `cadence:${eventOf(context.heard, cadence.arrival)?.measureNumber}:${cadence.kind}:${keyId(goal.key)}`,
        layer: "Cadence" as const,
        label: `${name} in ${key}`,
        claim: isAuthentic
          ? `The phrase closes on the tonic of ${key}, reached from its dominant: ${name.startsWith("Perfect") ? "a" : "an"} ${name.toLowerCase()}.`
          : `The phrase comes to rest on the dominant of ${key}: a half cadence.`,
        ...span,
      },
      {
        id: `phrase:${firstMeasure}:${eventOf(context.heard, cadence.arrival)?.measureNumber}`,
        layer: "Phrase" as const,
        label: "Phrase",
        claim:
          firstMeasure === lastMeasure
            ? `A phrase in measure ${firstMeasure}, closed by the ${name.toLowerCase()}.`
            : `Measures ${firstMeasure} to ${lastMeasure} form a phrase, closed by the ${name.toLowerCase()}.`,
        start: timeOfEvent(context, phraseStart) ?? 0,
        end: span.end,
      },
    ];
  });
}

function spanOf(
  context: Context,
  index: number,
): Readonly<{ start: number; end: number | undefined }> {
  const start =
    timeOfEvent(context, context.interpretation.segments[index]?.start ?? 0) ??
    0;
  return {
    start,
    end: isClosed(context, index)
      ? timeOfEvent(context, segmentEnd(context, index))
      : undefined,
  };
}
