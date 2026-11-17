/**
 * Embellishing tones. Once some chord tolerates a note as a possible decoration, the note opens in the roles a listener expects from its approach:
 * a note reached by step as a passing tone and a neighbor tone, since most embellishing tones are left by step (Kostka, Payne & Almén, p. 205).
 * A note held over from a chord into the next one, outside it, opens as a suspension, a retardation, and a pedal point.
 * The next note in its line settles which role it has, or that it has none, and opens the role it shows if that was not expected,
 * as when a note reached by step is left by leap or struck again.
 */

import {
  type Reaches,
  reachOf,
} from "#state/harmonicAnalysis/engine/answerReach.ts";
import {
  type Pending,
  rolesOf,
} from "#state/harmonicAnalysis/engine/decoration.ts";
import {
  type ChordHypothesis,
  covers,
  type EmbellishmentHypothesis,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { meeting } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Heard,
  hasEnded,
  noteOf,
  previousInLine,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import { nextInLineWithin } from "#state/harmonicAnalysis/observations/impliedVoice.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { noteAt } from "#state/harmonicAnalysis/observations/place.ts";
import { pitchClassesOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  appoggiatura,
  escapeTone,
} from "#state/harmonicAnalysis/patterns/embellishingFigure.ts";
import {
  embellishmentConditions,
  OPEN_EMBELLISHMENT_FIT,
  patternOfRole,
  type Role,
  roleInLine,
  rolesExpected,
} from "#state/harmonicAnalysis/patterns/embellishment.ts";

/** A note a chord tolerates, and the chord. */
export type Toleration = Readonly<{ pending: Pending; chordId: string }>;

export function openedEmbellishments(
  heard: Heard,
  tolerations: readonly Toleration[],
  hypotheses: ReadonlyMap<string, Hypothesis>,
  reaches: Reaches,
): readonly EmbellishmentHypothesis[] {
  const byNote = new Map<number, Toleration[]>();
  for (const each of tolerations)
    byNote.set(each.pending.noteId, [
      ...(byNote.get(each.pending.noteId) ?? []),
      each,
    ]);
  return [...byNote].flatMap(([noteId, each]) => {
    const note = noteOf(heard, noteId);
    const before = note === undefined ? undefined : previousInLine(heard, note);
    if (note === undefined || before === undefined) return [];
    const roles = new Set(each.flatMap((one) => expectedRolesOf(one.pending)));
    const restsOn = each.map((one) => one.chordId);
    return [...roles]
      .map((role) =>
        opened(heard, note, { role, before, start: note.eventIndex, restsOn }),
      )
      .filter((hypothesis) => !hypotheses.has(hypothesis.id))
      .map((hypothesis) => settled(heard, hypothesis, reaches));
  });
}

/** The roles the pending note can still take that a listener expects from its approach. */
function expectedRolesOf(pending: Pending): readonly Role[] {
  const expected = rolesExpected(pending.approach, pending.isAtChordStart);
  return rolesOf(pending).filter((role) => expected.includes(role));
}

/** A note a chord tolerated, the role in which the next note of its line left it, and the chord. */
export type Resolution = Readonly<{
  pending: Pending;
  role: Role;
  chordId: string;
}>;

/**
 * The embellishing tones that the notes after them have just shown and that no hypothesis holds yet, each opened as confirmed.
 * An embellishing tone already held gains the chords that it is now known to decorate as well.
 */
export function resolvedEmbellishments(
  heard: Heard,
  resolutions: readonly Resolution[],
  hypotheses: ReadonlyMap<string, Hypothesis>,
  reaches: Reaches,
): readonly EmbellishmentHypothesis[] {
  const found = new Map<string, EmbellishmentHypothesis>();
  for (const { pending, role, chordId } of resolutions) {
    const note = noteOf(heard, pending.noteId);
    const before = note === undefined ? undefined : previousInLine(heard, note);
    if (note === undefined || before === undefined) continue;
    const id = `melody:${note.id}:${role}`;
    const known = found.get(id) ?? hypotheses.get(id);
    if (known?.kind === "Embellishment") {
      if (!known.restsOn.includes(chordId))
        found.set(id, { ...known, restsOn: [...known.restsOn, chordId] });
      continue;
    }
    const start = note.eventIndex;
    found.set(
      id,
      settled(
        heard,
        opened(heard, note, { role, before, start, restsOn: [chordId] }),
        reaches,
      ),
    );
  }
  return [...found.values()];
}

/**
 * Suspensions and retardations held over a chord's arrival: notes struck before the chord began, still sounding as it begins,
 * outside it, and members of a chord they sounded in before.
 */
export function openedHeldOver(
  heard: Heard,
  chords: readonly ChordHypothesis[],
  hypotheses: ReadonlyMap<string, Hypothesis>,
  reaches: Reaches,
): readonly EmbellishmentHypothesis[] {
  // A note held over may have begun under a chord that has settled, so the chords are looked up by place.
  const wasMember = (note: ObservedNote) =>
    meeting(hypotheses, ["Chord"], note.eventIndex, note.eventIndex).some(
      (each) =>
        each.kind === "Chord" &&
        covers(each, note.eventIndex) &&
        pitchClassesOf(each.chord).includes(note.pitchClass),
    );
  const opening = chords.flatMap((chord) =>
    soundingAt(heard, chord.start)
      .filter(
        (note) =>
          note.eventIndex < chord.start &&
          !pitchClassesOf(chord.chord).includes(note.pitchClass) &&
          wasMember(note),
      )
      .flatMap((note) =>
        (["Suspension", "Retardation", "Pedal"] as const).map((role) =>
          opened(heard, note, {
            role,
            before: note,
            start: chord.start,
            restsOn: [chord.id],
          }),
        ),
      )
      .flatMap((hypothesis) => {
        const known = hypotheses.get(hypothesis.id);
        if (known === undefined) return [hypothesis];
        return known.start === hypothesis.start &&
          !known.restsOn.includes(chord.id)
          ? [{ ...hypothesis, restsOn: [...known.restsOn, chord.id] }]
          : [];
      }),
  );
  // A note held under several hypotheses about the new chord decorates each of them, so it rests on them all,
  // as it does under a chord that opens later and reaches back to where the note is held over.
  const merged = new Map<string, EmbellishmentHypothesis>();
  for (const each of opening) {
    const known = merged.get(each.id);
    merged.set(
      each.id,
      known === undefined
        ? each
        : { ...known, restsOn: [...known.restsOn, ...each.restsOn] },
    );
  }
  return [...merged.values()].map((each) => settled(heard, each, reaches));
}

/**
 * A pedal point as the chords above it go on: confirmed once a chord it belongs to begins while it is still held,
 * ended when it stops sounding after that, and closed if it stops sounding before.
 */
export function settledPedal(
  heard: Heard,
  hypothesis: EmbellishmentHypothesis,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): EmbellishmentHypothesis {
  const note = noteOf(heard, hypothesis.noteId);
  if (hypothesis.status !== "Open" || note === undefined) return hypothesis;
  const returning = meeting(
    hypotheses,
    ["Chord"],
    hypothesis.start + 1,
    heard.eventIndex,
  ).find(
    (each) =>
      each.kind === "Chord" &&
      isLive(each) &&
      each.start > hypothesis.start &&
      (heard.events[each.start]?.onset ?? Number.POSITIVE_INFINITY) <
        note.end &&
      pitchClassesOf(each.chord).includes(note.pitchClass),
  );
  const isConfirmed = returning !== undefined || hypothesis.fit === 1;
  const hasStopped = hasEnded(heard, note);
  if (!hasStopped && (!isConfirmed || hypothesis.fit === 1)) return hypothesis;
  return {
    ...hypothesis,
    end: hasStopped ? heard.eventIndex : hypothesis.end,
    status: hasStopped ? (isConfirmed ? "Ended" : "Closed") : "Open",
    fit: isConfirmed ? 1 : hypothesis.fit,
    reasons: [
      {
        condition: embellishmentConditions.left.Pedal,
        isMet: isConfirmed,
        noteIds: [],
        ...(returning === undefined ? {} : { via: returning.id }),
      },
    ],
  };
}

/**
 * The hypothesis once the next note in its line has been heard within the note's reach: confirmed if it leaves the note as its role requires, closed if not.
 * Where the reach passes first, the hypothesis lapses: it stays unconfirmed, and its span ends where the reach does.
 */
export function settled(
  heard: Heard,
  hypothesis: EmbellishmentHypothesis,
  reaches: Reaches,
): EmbellishmentHypothesis {
  const note = noteOf(heard, hypothesis.noteId);
  if (
    hypothesis.role === "Pedal" ||
    hypothesis.status !== "Open" ||
    hypothesis.end !== undefined ||
    note === undefined
  )
    return hypothesis;
  const found = nextInLineWithin(heard, note, reachOf(reaches, note.id));
  if (found === undefined) return hypothesis;
  if (found.kind === "Lapse") return { ...hypothesis, end: found.at };
  const after = found.note;
  const isConfirmed =
    roleInLine(hypothesis.beforeMidi, note.midi, after.midi) ===
    hypothesis.role;
  const kind =
    isConfirmed && hypothesis.role === "IncompleteNeighbor"
      ? incompleteNeighborKindOf(hypothesis.beforeMidi, note.midi, after.midi)
      : undefined;
  return {
    ...hypothesis,
    ...(kind === undefined
      ? {}
      : {
          pattern: kind.pattern,
          label: kind.label,
          claim: hypothesis.claim.replace(NAMES.IncompleteNeighbor, kind.name),
        }),
    end: after.eventIndex,
    status: isConfirmed ? "Ended" : "Closed",
    fit: isConfirmed ? 1 : hypothesis.fit,
    reasons: [
      {
        condition: embellishmentConditions.left[hypothesis.role],
        isMet: isConfirmed,
        noteIds: [after.id],
      },
    ],
  };
}

/**
 * Kostka's name for an incomplete neighbor: an appoggiatura if it is reached by leap and left by step,
 * an escape tone if reached by step and left by leap the other way. Any other keeps Burstein's name.
 */
function incompleteNeighborKindOf(
  beforeMidi: number,
  midi: number,
  afterMidi: number,
):
  | (Pick<EmbellishmentHypothesis, "pattern" | "label"> &
      Readonly<{ name: string }>)
  | undefined {
  const isLeap = (from: number, to: number) => Math.abs(to - from) > 2;
  const isTurned = Math.sign(afterMidi - midi) !== Math.sign(midi - beforeMidi);
  if (isLeap(beforeMidi, midi))
    return { pattern: appoggiatura, label: "App", name: "an appoggiatura" };
  return isLeap(midi, afterMidi) && isTurned
    ? { pattern: escapeTone, label: "ET", name: "an escape tone" }
    : undefined;
}

type Opening = Readonly<{
  role: Role;
  /** The note before in the line, or the note itself when it is held over. */
  before: ObservedNote;
  start: number;
  restsOn: readonly string[];
}>;

function opened(
  heard: Heard,
  note: ObservedNote,
  { role, before, start, restsOn }: Opening,
): EmbellishmentHypothesis {
  return {
    kind: "Embellishment",
    id: `melody:${note.id}:${role}`,
    layer: "Melody",
    label: LABELS[role],
    claim: claimOf(heard, note, before, role),
    pattern: patternOfRole(role),
    start,
    end: undefined,
    status: "Open",
    fit: OPEN_EMBELLISHMENT_FIT,
    restsOn,
    reasons: [
      {
        condition: embellishmentConditions.approached,
        isMet: true,
        noteIds: before.id === note.id ? [note.id] : [before.id, note.id],
      },
    ],
    noteId: note.id,
    role,
    beforeMidi: before.midi,
  };
}

const LABELS = {
  Passing: "P",
  Neighbor: "N",
  IncompleteNeighbor: "IN",
  Suspension: "Sus",
  Retardation: "Ret",
  Anticipation: "Ant",
  Pedal: "Ped",
} satisfies Record<Role, string>;

const NAMES = {
  Passing: "a passing tone",
  Neighbor: "a neighbor tone",
  IncompleteNeighbor: "an incomplete neighbor tone",
  Suspension: "a suspension",
  Retardation: "a retardation",
  Anticipation: "an anticipation",
  Pedal: "a pedal point",
} satisfies Record<Role, string>;

function claimOf(
  heard: Heard,
  note: ObservedNote,
  before: ObservedNote,
  role: Role,
): string {
  const name = capitalized(noteAt(note, heard.events));
  const from = nameOf(before.spelling);
  const reached =
    before.id === note.id
      ? "held over from the chord before"
      : before.midi === note.midi
        ? `repeated from the chord before`
        : `reached by ${isLeap(before, note) ? "leap" : "step"} from ${from}`;
  return `${name} is ${NAMES[role]}, ${reached}.`;
}

function isLeap(before: ObservedNote, note: ObservedNote): boolean {
  return Math.abs(note.midi - before.midi) > 2;
}

function capitalized(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}
