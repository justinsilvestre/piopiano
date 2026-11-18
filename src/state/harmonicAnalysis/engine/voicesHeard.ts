/**
 * The melody and inner-voice hypotheses as the engine heard them by an event, kept so that the next event works out again
 * only the part of each line from the first note it heard or moved into or out of the bass.
 * A line's hypotheses up to such a note are the same as before, since each hypothesis is a run of the line's notes in one voice.
 */
import type {
  Hypothesis,
  LineHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  lineOf,
  linesAmong,
  voiceLines,
  withLinesReplaced,
} from "#state/harmonicAnalysis/engine/lineHypotheses.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import type {
  Observations,
  ObservedNote,
} from "#state/harmonicAnalysis/observations/observations.ts";

export type VoicesHeard = Readonly<{
  /** How many notes had been heard. */
  noteCount: number;
  bassNoteIds: ReadonlySet<number>;
  /** The hypotheses of each line, in order, by the id of the line's first note. */
  linesByRoot: ReadonlyMap<number, readonly LineHypothesis[]>;
}>;

/**
 * The melody and inner-voice hypotheses that may differ from those heard before, given the notes heard as the bass,
 * with those no longer given closed, and the voices as now heard. With nothing heard before, every line is given.
 */
export function voicesRevised(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  bassNoteIds: ReadonlySet<number>,
  before: VoicesHeard | undefined,
): Readonly<{ lines: readonly Hypothesis[]; voices: VoicesHeard }> {
  if (before === undefined || before.noteCount > heard.notes.length) {
    const lines = voiceLines(heard, bassNoteIds);
    return {
      lines: withLinesReplaced(hypotheses, lines),
      voices: voicesOf(heard, bassNoteIds, lines),
    };
  }
  const index = lineIndexOf(heard);
  const changedFrom = earliestChangesByRoot(heard, bassNoteIds, before, index);
  const linesByRoot = new Map(before.linesByRoot);
  const revised: LineHypothesis[] = [];
  const dropped = new Set<string>();
  for (const [root, position] of [...changedFrom].sort(([a], [b]) => a - b)) {
    const earlier = before.linesByRoot.get(root) ?? [];
    const notes = index.notesByRoot.get(root) ?? [];
    const kept = keptBefore(earlier, position, index);
    const from = restartOf(kept, index);
    const heardNotes = notes
      .slice(from)
      .filter((note) => note.id < heard.notes.length);
    const recounted = linesAmong(heard, heardNotes, bassNoteIds);
    linesByRoot.set(root, [...kept, ...recounted]);
    revised.push(...recounted);
    const ids = new Set(recounted.map((each) => each.id));
    for (const each of earlier.slice(kept.length))
      if (!ids.has(each.id)) dropped.add(each.id);
  }
  const lines = withLinesReplaced(
    new Map(
      ofKinds(hypotheses, ["Line"])
        .filter((each) => dropped.has(each.id))
        .map((each) => [each.id, each]),
    ),
    revised,
  );
  return {
    lines,
    voices: { noteCount: heard.notes.length, bassNoteIds, linesByRoot },
  };
}

function voicesOf(
  heard: Heard,
  bassNoteIds: ReadonlySet<number>,
  lines: readonly LineHypothesis[],
): VoicesHeard {
  const linesByRoot = new Map<number, LineHypothesis[]>();
  for (const line of lines) {
    const root = lineOf(heard.observations, line.noteIds[0] as number);
    linesByRoot.set(root, [...(linesByRoot.get(root) ?? []), line]);
  }
  return { noteCount: heard.notes.length, bassNoteIds, linesByRoot };
}

/** For each line a note just heard or just moved into or out of the bass belongs to, the position in the line of the earliest such note. */
function earliestChangesByRoot(
  heard: Heard,
  bassNoteIds: ReadonlySet<number>,
  before: VoicesHeard,
  index: LineIndex,
): ReadonlyMap<number, number> {
  const changed = [
    ...heard.notes.slice(before.noteCount).map((note) => note.id),
    ...[...bassNoteIds].filter((id) => !before.bassNoteIds.has(id)),
    ...[...before.bassNoteIds].filter((id) => !bassNoteIds.has(id)),
  ];
  const found = new Map<number, number>();
  for (const id of changed) {
    const root = lineOf(heard.observations, id);
    const position = index.positionOf.get(id) ?? 0;
    found.set(root, Math.min(found.get(root) ?? position, position));
  }
  return found;
}

/** The line's hypotheses that end, with the note after them, before the note at the position. */
function keptBefore(
  lines: readonly LineHypothesis[],
  position: number,
  index: LineIndex,
): readonly LineHypothesis[] {
  const count = lines.findIndex(
    (each) => each.end === undefined || nextPositionOf(each, index) >= position,
  );
  return count < 0 ? lines : lines.slice(0, count);
}

/** Where in the line the notes after the hypotheses kept begin. */
function restartOf(kept: readonly LineHypothesis[], index: LineIndex): number {
  const last = kept.at(-1);
  return last === undefined ? 0 : nextPositionOf(last, index);
}

function nextPositionOf(line: LineHypothesis, index: LineIndex): number {
  return (index.positionOf.get(line.noteIds.at(-1) as number) ?? 0) + 1;
}

/** The notes of each line heard so far, in order, and the position of each note in its line. */
type LineIndex = {
  readonly notesByRoot: Map<number, ObservedNote[]>;
  readonly positionOf: Map<number, number>;
  count: number;
};

const indexesByObservations = new WeakMap<Observations, LineIndex>();

/** The index of the lines of the passage, extended to the notes heard. Notes are added as they are heard, never read ahead. */
function lineIndexOf(heard: Heard): LineIndex {
  const index = indexesByObservations.get(heard.observations) ?? {
    notesByRoot: new Map(),
    positionOf: new Map(),
    count: 0,
  };
  indexesByObservations.set(heard.observations, index);
  for (const note of heard.notes.slice(index.count)) {
    const root = lineOf(heard.observations, note.id);
    const notes = index.notesByRoot.get(root) ?? [];
    index.positionOf.set(note.id, notes.length);
    notes.push(note);
    index.notesByRoot.set(root, notes);
  }
  index.count = Math.max(index.count, heard.notes.length);
  return index;
}
