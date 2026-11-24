/**
 * Melodic figures made of embellishing tones. A neighbor group is an escape tone followed in its line by an appoggiatura that returns to the tone before both;
 * a chain of suspensions, a suspension whose resolution is held or struck again as the next suspension;
 * a bass suspension, a suspension in the lowest voice; and a consonant suspension, one that forms a consonance with the bass.
 * A free anticipation is a note reached and left by leap that lies outside the chord still sounding around it and belongs to the chord that follows.
 * Each lasts as long as the tones it is made of, and closes once they no longer have their roles.
 */

import { statusAfter } from "#state/harmonicAnalysis/engine/derived.ts";
import type {
  EmbellishmentHypothesis,
  FigureHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { bassNoteOf } from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import {
  bassAt,
  type Heard,
  nextInLine,
  noteOf,
  previousInLine,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { modulo } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  changedRanges,
  meetsAny,
  type Range,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import { pitchClassesOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  appoggiatura,
  bassSuspension,
  chainOfSuspensions,
  consonantSuspension,
  escapeTone,
  freeAnticipation,
  neighborGroup,
} from "#state/harmonicAnalysis/patterns/embellishingFigure.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const figureConditions = {
  neighborGroup:
    "An escape tone steps away from a tone and leaps past it to an appoggiatura, which steps back to it.",
  chain:
    "The suspension resolves to the note held or struck again as the next suspension.",
  bass: "The suspended note is the lowest sounding.",
  consonant:
    "The suspended note forms a third, fifth, sixth or octave with the bass.",
  freeAnticipation:
    "A note reached and left by leap lies outside the chord still sounding around it and belongs to the chord that follows.",
} as const;

/** Semitones above the bass, within the octave, that make a consonance: thirds, the fifth, sixths and the octave (Kostka, Payne & Almén, p. 21). */
const CONSONANCES = [0, 3, 4, 7, 8, 9];

/**
 * The figures from the embellishing tones and notes near what changed, and, closed, those they gave before and no longer give.
 * A free anticipation is found from its note, so it is kept by the event its note begins at.
 */
export function derivedFigures(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
): readonly FigureHypothesis[] {
  const all = ofKinds(hypotheses, ["Chord", "Embellishment", "Figure"]);
  const tones = all.flatMap((each) =>
    each.kind === "Embellishment" && each.status === "Ended" ? [each] : [],
  );
  const ranges = changedRanges(
    changes,
    hypotheses,
    (each) => each.kind === "Embellishment" || each.kind === "Chord",
    heard.eventIndex,
  );
  const near = new Set(changes.keys());
  for (const tone of tones)
    if (meetsAny(ranges, reachOf(heard, tone))) near.add(tone.id);
  for (const note of heard.notes) {
    const after = nextInLine(heard, note);
    if (
      after !== undefined &&
      meetsAny(ranges, [note.eventIndex - 1, after.eventIndex + 1])
    )
      near.add(eventKey(note.eventIndex));
  }
  const nearNotes = heard.notes.filter((note) =>
    near.has(eventKey(note.eventIndex)),
  );
  const nearTones = tones.filter((each) => near.has(each.id));
  const found = new Map<string, FigureHypothesis>();
  for (const figure of [
    ...neighborGroups(heard, tones, nearTones),
    ...suspensionFigures(heard, hypotheses, tones, nearTones),
    ...freeAnticipations(heard, hypotheses, nearNotes),
  ])
    found.set(figure.id, figure);
  return rebuiltFrom(
    found,
    all.flatMap((each) => (each.kind === "Figure" ? [each] : [])),
    (each) =>
      each.pattern === freeAnticipation
        ? eventKey(each.start)
        : each.restsOn[0],
    near,
  );
}

/**
 * The events a tone's figures read: its own span, widened by an event, and, for a suspension, up to the note after its resolution,
 * which a following suspension may strike again.
 */
function reachOf(heard: Heard, tone: EmbellishmentHypothesis): Range {
  const note = noteOf(heard, tone.noteId);
  const resolution = note === undefined ? undefined : nextInLine(heard, note);
  const after =
    resolution === undefined ? undefined : nextInLine(heard, resolution);
  const end =
    tone.role !== "Suspension"
      ? (tone.end ?? Number.POSITIVE_INFINITY)
      : (after?.eventIndex ?? Number.POSITIVE_INFINITY);
  return [tone.start - 1, end + 1];
}

function eventKey(eventIndex: number): string {
  return `event:${eventIndex}`;
}

function neighborGroups(
  heard: Heard,
  tones: readonly EmbellishmentHypothesis[],
  firsts: readonly EmbellishmentHypothesis[],
): readonly FigureHypothesis[] {
  const byNote = new Map(tones.map((each) => [each.noteId, each]));
  return firsts.flatMap((first) => {
    const note = noteOf(heard, first.noteId);
    const next = note === undefined ? undefined : nextInLine(heard, note);
    const second = next === undefined ? undefined : byNote.get(next.id);
    const after = next === undefined ? undefined : nextInLine(heard, next);
    if (
      first.pattern !== escapeTone ||
      second?.pattern !== appoggiatura ||
      after?.midi !== first.beforeMidi
    )
      return [];
    return [
      figure(neighborGroup, [first, second], {
        label: "NG",
        claim:
          "Two neighbors in turn, one on each side, embellish the tone they leave and return to.",
        condition: figureConditions.neighborGroup,
      }),
    ];
  });
}

function suspensionFigures(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  tones: readonly EmbellishmentHypothesis[],
  firsts: readonly EmbellishmentHypothesis[],
): readonly FigureHypothesis[] {
  const suspensions = tones.filter((each) => each.role === "Suspension");
  const isSuspension = (each: EmbellishmentHypothesis) =>
    each.role === "Suspension";
  return firsts.filter(isSuspension).flatMap((suspension) => {
    const note = noteOf(heard, suspension.noteId);
    if (note === undefined) return [];
    const bass = bassOfDecorated(heard, hypotheses, suspension);
    const resolution = nextInLine(heard, note);
    const next = suspensions.find(
      (other) =>
        resolution !== undefined &&
        other.start > suspension.start &&
        isPreparedBy(heard, other, resolution),
    );
    return [
      ...(bass?.id === note.id
        ? [
            figure(bassSuspension, [suspension], {
              label: "2–3",
              claim:
                "The bass is held over the chord above it and resolves down by step.",
              condition: figureConditions.bass,
            }),
          ]
        : []),
      ...(bass !== undefined &&
      bass.id !== note.id &&
      CONSONANCES.includes(modulo(note.midi - bass.midi, 12))
        ? [
            figure(consonantSuspension, [suspension], {
              label: "Sus (consonant)",
              claim:
                "A note held over and resolved down by step like a suspension, though it is consonant with the bass.",
              condition: figureConditions.consonant,
            }),
          ]
        : []),
      ...(next === undefined
        ? []
        : [
            figure(chainOfSuspensions, [suspension, next], {
              label: "Sus chain",
              claim:
                "The resolution of one suspension is the preparation of the next.",
              condition: figureConditions.chain,
            }),
          ]),
    ];
  });
}

/** Whether the suspension's note is the given note held over, or that note struck again. */
/** The note in the bass of the chord an embellishing tone decorates, where it begins. */
function bassOfDecorated(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  tone: EmbellishmentHypothesis,
): ObservedNote | undefined {
  const chord = tone.restsOn
    .map((id) => hypotheses.get(id))
    .find((each) => each?.kind === "Chord");
  return chord?.kind === "Chord"
    ? bassNoteOf(heard, chord, tone.start)
    : bassAt(heard, tone.start);
}

function isPreparedBy(
  heard: Heard,
  suspension: EmbellishmentHypothesis,
  preparation: ObservedNote,
): boolean {
  const note = noteOf(heard, suspension.noteId);
  return (
    note !== undefined &&
    (note.id === preparation.id ||
      (previousInLine(heard, note)?.id === preparation.id &&
        note.midi === preparation.midi))
  );
}

function freeAnticipations(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  notes: readonly ObservedNote[],
): readonly FigureHypothesis[] {
  const chords = ofKinds(hypotheses, [
    "Chord",
    "Embellishment",
    "Figure",
  ]).flatMap((each) => (each.kind === "Chord" && isLive(each) ? [each] : []));
  const isLeap = (from: ObservedNote, to: ObservedNote) =>
    Math.abs(to.midi - from.midi) > 2;
  return notes.flatMap((note) => {
    const before = previousInLine(heard, note);
    const after = nextInLine(heard, note);
    if (
      before === undefined ||
      after === undefined ||
      !isLeap(before, note) ||
      !isLeap(note, after)
    )
      return [];
    const others = soundingAt(heard, note.eventIndex).filter(
      (each) => each.id !== note.id,
    );
    const ending = chords.find(
      (each) =>
        each.start < note.eventIndex &&
        each.end !== undefined &&
        each.end >= note.eventIndex &&
        each.end <= after.eventIndex &&
        !pitchClassesOf(each.chord).includes(note.pitchClass) &&
        others.every((other) =>
          pitchClassesOf(each.chord).includes(other.pitchClass),
        ),
    );
    const following = chords.find(
      (each) =>
        each.start === after.eventIndex &&
        pitchClassesOf(each.chord).includes(note.pitchClass),
    );
    if (ending === undefined || following === undefined) return [];
    return [
      figure(freeAnticipation, [ending, following], {
        label: "Ant (free)",
        claim:
          "A note reached and left by leap sounds a note of the next chord before that chord arrives.",
        condition: figureConditions.freeAnticipation,
        id: `figure:${freeAnticipation.id}:${note.id}:${following.id}`,
        start: note.eventIndex,
        end: after.eventIndex,
      }),
    ];
  });
}

type Words = Readonly<{
  label: string;
  claim: string;
  condition: string;
  id?: string;
  start?: number;
  end?: number;
}>;

function figure(
  pattern: Pattern,
  parts: readonly Hypothesis[],
  words: Words,
): FigureHypothesis {
  const first = parts[0] as Hypothesis;
  const last = parts.at(-1) as Hypothesis;
  return {
    kind: "Figure",
    id:
      words.id ??
      `figure:${pattern.id}:${parts.map((each) => each.id).join(">")}`,
    layer: "Melody",
    label: words.label,
    claim: words.claim,
    pattern,
    start: words.start ?? first.start,
    end: words.end ?? last.end,
    status: words.end === undefined ? statusAfter(last) : "Ended",
    fit: 1,
    restsOn: parts.map((each) => each.id),
    reasons: [
      { condition: words.condition, isMet: true, noteIds: [], via: last.id },
    ],
  };
}
