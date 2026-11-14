/**
 * Hypotheses: instances of catalog patterns at places in the music, such as "a C-major triad over measures 1–2" or "the D in measure 3 is a passing tone".
 * The hypotheses at an event are those that some consistent interpretation of everything heard so far holds.
 * Each has a support: how much of its pattern's definition the notes heard so far meet.
 * A hypothesis's id is the same at every event, so that its history can be followed.
 */
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import type {
  Chart,
  ChartState,
} from "#state/harmonicAnalysis/engine/chart.ts";
import {
  type Liveness,
  STILL_GOING,
} from "#state/harmonicAnalysis/engine/liveness.ts";
import { functionName } from "#state/harmonicAnalysis/engine/readingWords.ts";
import {
  isChordTone,
  type SpanOption,
} from "#state/harmonicAnalysis/engine/spanOption.ts";
import {
  type Heard,
  previousInLine,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { noteAt } from "#state/harmonicAnalysis/observations/place.ts";
import {
  authenticCadence,
  cadenceFit,
  halfCadence,
  isHalfCadenceGoal,
  perfectAuthenticCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  chordFit,
  chordId,
  entryOf,
  symbolOf,
  wordsFor,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  type EmbellishmentShape,
  embellishmentShapeOf,
  neighborTone,
  OPEN_EMBELLISHMENT_FIT,
  passingTone,
} from "#state/harmonicAnalysis/patterns/embellishment.ts";
import {
  keyFit,
  keyId,
  keyName,
  majorKey,
  minorKey,
  modulation,
} from "#state/harmonicAnalysis/patterns/key.ts";
import {
  diatonicChord,
  secondaryDominant,
  secondaryLeadingToneChord,
} from "#state/harmonicAnalysis/patterns/numeral.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";

export type Hypothesis = Readonly<{
  id: string;
  layer: Layer;
  label: string;
  claim: string;
  /** Where the hypothesis lies, in whole notes from the start of the passage. One with no end can still be going on. */
  start: number;
  end: number | undefined;
  /** The catalog pattern the hypothesis is an instance of. */
  pattern: Pattern;
  /** The share of the pattern's defining conditions that the notes heard so far meet, from 0 to 1. */
  support: number;
}>;

/** Where a hypothesis lies, by event: from the event it begins at to the event the next one begins at, or `STILL_GOING`. */
type Extent = Readonly<{ start: number; end: number }>;

/** Every hypothesis that some consistent interpretation of the music heard so far holds, by id. */
export function hypothesesOf(
  chart: Chart,
  liveness: Liveness,
  heard: Heard,
): ReadonlyMap<string, Hypothesis> {
  const found = new Map<string, Hypothesis>();
  const add = (hypothesis: Hypothesis) =>
    found.set(hypothesis.id, longer(found.get(hypothesis.id), hypothesis));
  for (const [option, end] of liveness.endOf)
    for (const each of spanHypotheses(heard, option, {
      start: option.start,
      end,
    }))
      add(each);
  for (const [state, keyEnd] of liveness.keyEndOf) {
    if (state.event !== state.option.start) continue;
    const extent = {
      start: state.option.start,
      end: liveness.endOf.get(state.option) ?? STILL_GOING,
    };
    if (state.beginsKey)
      add(
        keyHypothesis(heard, state.option, {
          start: state.option.start,
          end: keyEnd,
        }),
      );
    for (const each of cadenceHypotheses(heard, state, extent)) add(each);
  }
  for (const each of melodicHypotheses(chart, liveness, heard)) add(each);
  return found;
}

/** Of two statements of the same hypothesis from different interpretations, the one that lasts longer. */
function longer(known: Hypothesis | undefined, other: Hypothesis): Hypothesis {
  if (known === undefined || known.end === undefined) return known ?? other;
  return other.end === undefined || other.end > known.end ? other : known;
}

function timesOf(
  heard: Heard,
  extent: Extent,
): Readonly<{ start: number; end: number | undefined }> {
  return {
    start: heard.events[extent.start]?.onset ?? 0,
    end:
      extent.end === STILL_GOING ? undefined : heard.events[extent.end]?.onset,
  };
}

/** The notes that begin within the extent. */
function notesWithin(heard: Heard, extent: Extent): readonly ObservedNote[] {
  return heard.notes.filter(
    (note) => note.eventIndex >= extent.start && note.eventIndex < extent.end,
  );
}

function spanHypotheses(
  heard: Heard,
  option: SpanOption,
  extent: Extent,
): readonly Hypothesis[] {
  const chord = wordsFor(option.chord);
  const bass = option.bass?.spelling;
  const label = symbolOf(option.chord, bass);
  const sounding = new Set(
    [...soundingAt(heard, extent.start), ...notesWithin(heard, extent)].map(
      (note) => note.pitchClass,
    ),
  );
  const harmony: Hypothesis = {
    id: `harmony:${option.start}:${chordId(option.chord)}`,
    layer: "Harmony",
    label,
    claim: `The notes here form a ${chord}${bass === undefined || label === symbolOf(option.chord) ? "" : `, with ${nameOf(bass)} in the bass`}.`,
    ...timesOf(heard, extent),
    pattern: entryOf(option.chord.quality),
    support: chordFit(option.chord, sounding),
  };
  const numeral = option.numeral;
  if (numeral === undefined) return [harmony];
  return [
    harmony,
    {
      id: `function:${option.start}:${chordId(option.chord)}:${keyId(option.key)}`,
      layer: "Function",
      label: `${nameOf(option.key.tonic)}${option.key.mode === "Minor" ? "m" : ""}: ${numeral.text}`,
      claim: `In ${keyName(option.key)}, the ${chord} is ${numeral.text}, ${functionName(numeral)}.`,
      ...timesOf(heard, extent),
      pattern:
        numeral.kind === "Diatonic"
          ? diatonicChord
          : numeral.text.startsWith("V")
            ? secondaryDominant
            : secondaryLeadingToneChord,
      support: 1,
    },
  ];
}

function keyHypothesis(
  heard: Heard,
  option: SpanOption,
  extent: Extent,
): Hypothesis {
  const isOpening = option.start === 0;
  return {
    id: `key:${option.start}:${keyId(option.key)}`,
    layer: "Key",
    label: keyName(option.key),
    claim: isOpening
      ? `The music is in ${keyName(option.key)}.`
      : `The music changes key to ${keyName(option.key)}.`,
    ...timesOf(heard, extent),
    pattern: isOpening
      ? option.key.mode === "Major"
        ? majorKey
        : minorKey
      : modulation,
    support: keyFit(option.key, notesWithin(heard, extent)),
  };
}

function cadenceHypotheses(
  heard: Heard,
  state: ChartState,
  extent: Extent,
): readonly Hypothesis[] {
  const { option, authentic } = state;
  const key = keyName(option.key);
  const place = `cadence:${heard.events[option.start]?.measureNumber}`;
  const found: Hypothesis[] = [];
  if (authentic !== undefined)
    found.push({
      id: `${place}:Authentic:${keyId(option.key)}`,
      layer: "Cadence",
      label: `${authentic.isPerfect ? "Perfect" : "Imperfect"} authentic cadence in ${key}`,
      claim: `The phrase closes on the tonic of ${key}, reached from its dominant: ${authentic.isPerfect ? "a perfect" : "an imperfect"} authentic cadence.`,
      ...timesOf(heard, extent),
      pattern: authentic.isPerfect ? perfectAuthenticCadence : authenticCadence,
      support: cadenceFit("Authentic"),
    });
  if (isHalfCadenceGoal(option.chord, option.numeral))
    found.push({
      id: `${place}:Half:${keyId(option.key)}`,
      layer: "Cadence",
      label: `Half cadence in ${key}`,
      claim: `The phrase comes to rest on the dominant of ${key}: a half cadence.`,
      ...timesOf(heard, extent),
      pattern: halfCadence,
      support: cadenceFit("Half"),
    });
  return found;
}

/**
 * The notes heard as passing or neighbor tones: those outside their chord in some live state where they begin.
 * Until the next note in its line is heard, such a note may become either, as far as the notes before it allow.
 */
function melodicHypotheses(
  chart: Chart,
  liveness: Liveness,
  heard: Heard,
): readonly Hypothesis[] {
  return heard.notes.flatMap((note) => {
    const outside = (chart.statesAt[note.eventIndex] ?? []).filter(
      (state) =>
        liveness.keyEndOf.has(state) && !isChordTone(state.option, note),
    );
    if (outside.length === 0) return [];
    const shape = embellishmentShapeOf(heard, note);
    if (shape !== undefined) return [melodicHypothesis(heard, note, shape)];
    const before = previousInLine(heard, note);
    if (before === undefined) return [];
    const canBeNeighbor = outside.some((state) =>
      state.memory.pending.some(
        (each) => each.note.id === note.id && each.isBeforeChordTone,
      ),
    );
    return (
      canBeNeighbor
        ? (["Passing", "Neighbor"] as const)
        : (["Passing"] as const)
    ).map((kind) => openHypothesis(heard, note, before, kind));
  });
}

function melodicHypothesis(
  heard: Heard,
  note: ObservedNote,
  { kind, before, after, isAccented }: EmbellishmentShape,
): Hypothesis {
  const name = capitalized(noteAt(note, heard.events));
  const role =
    kind === "Passing"
      ? `a passing tone between ${nameOf(before.spelling)} and ${nameOf(after.spelling)}`
      : `a neighbor tone of ${nameOf(before.spelling)}`;
  const accent = isAccented
    ? " It falls on a stronger beat than the note it moves to, so it is an accented one."
    : "";
  return {
    ...melodicBase(note, kind),
    claim: `${name} is ${role}.${accent}`,
    support: 1,
  };
}

function openHypothesis(
  heard: Heard,
  note: ObservedNote,
  before: ObservedNote,
  kind: "Passing" | "Neighbor",
): Hypothesis {
  const name = capitalized(noteAt(note, heard.events));
  return {
    ...melodicBase(note, kind),
    claim: `${name} is reached by step from ${nameOf(before.spelling)} and may be a ${kind === "Passing" ? "passing" : "neighbor"} tone, depending on the next note in its line.`,
    support: OPEN_EMBELLISHMENT_FIT,
  };
}

function melodicBase(note: ObservedNote, kind: "Passing" | "Neighbor") {
  return {
    id: `melody:${note.id}:${kind}`,
    layer: "Melody" as const,
    label: kind === "Passing" ? "P" : "N",
    start: note.onset,
    end: note.end,
    pattern: kind === "Passing" ? passingTone : neighborTone,
  };
}

function capitalized(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}
