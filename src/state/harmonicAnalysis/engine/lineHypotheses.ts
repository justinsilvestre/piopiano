/**
 * Melody and inner-voice hypotheses: which voice above the bass each melodic line's notes belong to.
 * The voices are the melodic lines (Burstein & Straus, p. 98). A line whose note is in the top voice where it begins is the melody there,
 * and any other line is an inner voice, as the notes an accompaniment figure plays above the bass are (Kostka, Payne & Almén, p. 115).
 * Notes heard as the bass on the best path of bass hypotheses belong to the bass, so a line that is sometimes the bass is split around them.
 * The hypotheses follow the bass hypotheses rather than competing with each other, and are worked out again whenever the best path of the bass changes.
 */

import type {
  Hypothesis,
  LineHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  topAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type {
  Observations,
  ObservedNote,
} from "#state/harmonicAnalysis/observations/observations.ts";
import { innerVoice, melody } from "#state/harmonicAnalysis/patterns/voice.ts";

type Role = LineHypothesis["role"];

export const lineConditions = {
  Melody:
    "Its notes are the highest where they begin, or the melody is resting.",
  Inner: "Its notes lie between the melody and the bass.",
  regrouped:
    "The notes heard as the bass have changed, so its line is divided differently.",
} as const;

/** The melody and inner-voice hypotheses of the notes heard, given the notes heard as the bass. */
export function voiceLines(
  heard: Heard,
  bassNoteIds: ReadonlySet<number>,
): readonly LineHypothesis[] {
  const lines = new Map<number, ObservedNote[]>();
  for (const note of heard.notes) {
    const root = lineOf(heard.observations, note.id);
    const notes = lines.get(root);
    if (notes === undefined) lines.set(root, [note]);
    else notes.push(note);
  }
  return [...lines.values()].flatMap((notes) =>
    linesAmong(heard, notes, bassNoteIds),
  );
}

/**
 * The melody and inner-voice hypotheses of a run of one line's notes, in order, given the notes heard as the bass.
 * The run begins with the line's first note or with the note after the end of one of its hypotheses.
 */
export function linesAmong(
  heard: Heard,
  notes: readonly ObservedNote[],
  bassNoteIds: ReadonlySet<number>,
): readonly LineHypothesis[] {
  const roleOf = (note: ObservedNote): Role | undefined => {
    if (bassNoteIds.has(note.id)) return undefined;
    const top = topAt(heard, note.eventIndex);
    return top !== undefined &&
      lineOf(heard.observations, top.id) === lineOf(heard.observations, note.id)
      ? "Melody"
      : "Inner";
  };
  return stretchesOf(notes, roleOf).map(lineHypothesis);
}

/** The given line hypotheses, with any earlier one still live that they no longer include closed. */
export function withLinesReplaced(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  lines: readonly LineHypothesis[],
): readonly Hypothesis[] {
  const ids = new Set(lines.map((each) => each.id));
  const reason: Reason = {
    condition: lineConditions.regrouped,
    isMet: false,
    noteIds: [],
  };
  const gone = [...hypotheses.values()].flatMap((each) =>
    each.kind === "Line" &&
    (each.status === "Open" || each.status === "Ended") &&
    !ids.has(each.id)
      ? [{ ...each, status: "Closed" as const, reasons: [reason] }]
      : [],
  );
  return [...lines, ...gone];
}

type Stretch = Readonly<{
  role: Role;
  notes: readonly ObservedNote[];
  /** The note of the line after the stretch, if heard. */
  next: ObservedNote | undefined;
}>;

/** The runs of a line's notes in one role, in order, leaving out the notes in the bass. */
function stretchesOf(
  notes: readonly ObservedNote[],
  roleOf: (note: ObservedNote) => Role | undefined,
): readonly Stretch[] {
  const stretches: Stretch[] = [];
  let current: { role: Role; notes: ObservedNote[] } | undefined;
  for (const note of notes) {
    const role = roleOf(note);
    if (current !== undefined && current.role !== role) {
      stretches.push({ ...current, next: note });
      current = undefined;
    }
    if (role === undefined) continue;
    current ??= { role, notes: [] };
    current.notes.push(note);
  }
  if (current !== undefined) stretches.push({ ...current, next: undefined });
  return stretches;
}

function lineHypothesis({ role, notes, next }: Stretch): LineHypothesis {
  const first = notes[0] as ObservedNote;
  const noteIds = notes.map((note) => note.id);
  const isMelody = role === "Melody";
  return {
    kind: "Line",
    id: `line:${first.id}`,
    layer: "Voice",
    label: isMelody ? "Melody" : "Inner voice",
    claim: isMelody
      ? "These notes make the melody, the highest voice."
      : "These notes make an inner voice, between the melody and the bass.",
    pattern: isMelody ? melody : innerVoice,
    start: first.eventIndex,
    end: next?.eventIndex,
    status: next === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn: [],
    reasons: [{ condition: lineConditions[role], isMet: true, noteIds }],
    role,
    noteIds,
  };
}

/** The id of the first note of the note's melodic line, which names the line. */
export function lineOf(observations: Observations, id: number): number {
  const known = rootsByObservations.get(observations) ?? new Map();
  rootsByObservations.set(observations, known);
  const found = known.get(id);
  if (found !== undefined) return found;
  const before = observations.previousInLine.get(id);
  const root = before === undefined ? id : lineOf(observations, before);
  known.set(id, root);
  return root;
}

const rootsByObservations = new WeakMap<Observations, Map<number, number>>();
