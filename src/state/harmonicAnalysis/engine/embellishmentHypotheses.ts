/**
 * Passing and neighbor tones. A note opens as both, or as a passing tone alone when it follows another passing tone,
 * once some chord tolerates it as a possible decoration. The next note in its line settles which it is, or that it is neither.
 */
import type { Pending } from "#state/harmonicAnalysis/engine/decoration.ts";
import type {
  EmbellishmentHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  nextInLine,
  noteOf,
  previousInLine,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { noteAt } from "#state/harmonicAnalysis/observations/place.ts";
import {
  embellishmentConditions,
  embellishmentShapeOf,
  neighborTone,
  OPEN_EMBELLISHMENT_FIT,
  passingTone,
} from "#state/harmonicAnalysis/patterns/embellishment.ts";

/** A note a chord tolerates, and the chord. */
export type Toleration = Readonly<{ pending: Pending; chordId: string }>;

export function openedEmbellishments(
  heard: Heard,
  tolerations: readonly Toleration[],
  hypotheses: ReadonlyMap<string, Hypothesis>,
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
    const roles = each.some((one) => one.pending.isFromMember)
      ? (["Passing", "Neighbor"] as const)
      : (["Passing"] as const);
    const restsOn = each.map((one) => one.chordId);
    return roles
      .map((role) => opened(heard, note, before, role, restsOn))
      .filter((hypothesis) => !hypotheses.has(hypothesis.id))
      .map((hypothesis) => settled(heard, hypothesis));
  });
}

/** The hypothesis once the next note in its line has been heard: confirmed if it leaves the note as its role requires, closed if not. */
export function settled(
  heard: Heard,
  hypothesis: EmbellishmentHypothesis,
): EmbellishmentHypothesis {
  const note = noteOf(heard, hypothesis.noteId);
  const after = note === undefined ? undefined : nextInLine(heard, note);
  if (hypothesis.status !== "Open" || note === undefined || after === undefined)
    return hypothesis;
  const isConfirmed =
    embellishmentShapeOf(heard, note)?.kind === hypothesis.role;
  return {
    ...hypothesis,
    end: after.eventIndex,
    status: isConfirmed ? "Ended" : "Closed",
    support: isConfirmed ? 1 : hypothesis.support,
    reasons: [
      {
        condition:
          hypothesis.role === "Passing"
            ? embellishmentConditions.passingLeft
            : embellishmentConditions.neighborLeft,
        isMet: isConfirmed,
        noteIds: [after.id],
      },
    ],
  };
}

function opened(
  heard: Heard,
  note: ObservedNote,
  before: ObservedNote,
  role: "Passing" | "Neighbor",
  restsOn: readonly string[],
): EmbellishmentHypothesis {
  const name = capitalized(noteAt(note, heard.events));
  const kind = role === "Passing" ? "passing" : "neighbor";
  return {
    kind: "Embellishment",
    id: `melody:${note.id}:${role}`,
    layer: "Melody",
    label: role === "Passing" ? "P" : "N",
    claim: `${name} is a ${kind} tone, reached by step from ${nameOf(before.spelling)}.`,
    pattern: role === "Passing" ? passingTone : neighborTone,
    start: note.eventIndex,
    end: undefined,
    status: "Open",
    support: OPEN_EMBELLISHMENT_FIT,
    restsOn,
    reasons: [
      {
        condition: embellishmentConditions.approached,
        isMet: true,
        noteIds: [before.id, note.id],
      },
    ],
    noteId: note.id,
    role,
  };
}

function capitalized(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}
