/**
 * The expectations raised by embellishing tones. A note heard as a passing tone, a neighbor tone, a suspension, and so on
 * is one only if the next note in its line leaves it as its definition says, so until that note is heard the reading expects it.
 * A note that goes another way no longer fits the definition, and the reading is closed.
 * A pedal point expects no particular note, and raises nothing here.
 */
import type { Reaches } from "#state/harmonicAnalysis/engine/expectations/answerReach.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import {
  expectationOfNote,
  type NoteTendency,
  type Raiser,
} from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import {
  type RaiserBySource,
  raiserOf,
  raisingOf,
} from "#state/harmonicAnalysis/engine/expectations/expectationSources.ts";
import { ExpectationsKept } from "#state/harmonicAnalysis/engine/expectations/expectationsKept.ts";
import {
  type EmbellishmentHypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  embellishmentConditions,
  type Role,
  roleInLine,
} from "#state/harmonicAnalysis/patterns/embellishment.ts";

type Steps = NoteTendency["steps"];

const kept = new ExpectationsKept();

export const embellishingToneRaisers: readonly RaiserBySource[] = [
  (heard, hypotheses, reaches) =>
    raisingOf({
      sources: ofKinds(hypotheses, ["Embellishment"]).filter(
        (each) => each.kind === "Embellishment",
      ),
      raise: (each) =>
        kept.of(heard, [each], true, () => leftOf(heard, each, reaches)),
    }),
];

export const embellishingToneExpectations: Raiser = raiserOf(
  embellishingToneRaisers,
);

/** The expectation an embellishing tone raises of how its line leaves it, while the reading still says it. */
function leftOf(
  heard: Heard,
  each: EmbellishmentHypothesis,
  reaches: Reaches,
): readonly Expectation[] {
  if (!isStillSaid(each)) return [];
  const note = noteOf(heard, each.noteId);
  if (note === undefined) return [];
  const condition = embellishmentConditions.left[each.role];
  const expectation = expectationOfNote(
    heard,
    each.id,
    note,
    {
      ground: { kind: "Definition", pattern: each.pattern, condition },
      groundId: "left",
      steps: stepsExpected(each, note.midi),
      ...inWordsOf(each, note.midi),
      verdictOn: (next) =>
        roleInLine(each.beforeMidi, note.midi, next) === each.role,
    },
    reaches,
  );
  return [{ ...expectation, from: each.start }];
}

/**
 * Whether the reading still says what it expected: while it takes part in the analysis,
 * and once the next note in its line has closed it by going another way. A reading that fell with the chord it decorates says nothing.
 */
function isStillSaid(embellishment: EmbellishmentHypothesis): boolean {
  if (embellishment.role === "Pedal") return false;
  const isClosedByItsLine =
    embellishment.status === "Closed" &&
    embellishment.end !== undefined &&
    embellishment.fit < 1;
  return isLive(embellishment) || isClosedByItsLine;
}

const DOWN: Steps = [
  { letters: -1, semitones: -1 },
  { letters: -1, semitones: -2 },
];
const UP: Steps = [
  { letters: 1, semitones: 1 },
  { letters: 1, semitones: 2 },
];

/** The notes that would leave the embellishing tone as its role requires, where they can be named before they are heard. */
function stepsExpected(
  { role, beforeMidi }: EmbellishmentHypothesis,
  midi: number,
): Steps {
  const isRising = midi > beforeMidi;
  const byRole = {
    Passing: isRising ? UP : DOWN,
    Neighbor: [{ letters: isRising ? -1 : 1, semitones: beforeMidi - midi }],
    // Reached by leap, it is left by step either way; reached by step, it is left by a leap that cannot be named beforehand.
    IncompleteNeighbor: isEscaping({ role, beforeMidi }, midi)
      ? []
      : [...DOWN, ...UP],
    Suspension: DOWN,
    Retardation: UP,
    Anticipation: [{ letters: 0, semitones: 0 }],
    Pedal: [],
  } satisfies Record<Role, Steps>;
  return byRole[role];
}

/** What is expected of the note in words, where its role leaves more than one note to meet it or names the same note. */
function inWordsOf(
  embellishment: EmbellishmentHypothesis,
  midi: number,
): Pick<NoteTendency, "inWords"> {
  const isRising = midi > embellishment.beforeMidi;
  const byRole = {
    Passing: isRising ? "on up by step" : "on down by step",
    Neighbor: undefined,
    IncompleteNeighbor: isEscaping(embellishment, midi)
      ? "away by leap"
      : "away by step",
    Suspension: "down by step",
    Retardation: "up by step",
    Anticipation: "again",
    Pedal: undefined,
  } satisfies Record<Role, string | undefined>;
  const inWords = byRole[embellishment.role];
  return inWords === undefined ? {} : { inWords };
}

/** Whether the note is an incomplete neighbor reached by step, which is left by leap as an escape tone is. */
function isEscaping(
  { role, beforeMidi }: Pick<EmbellishmentHypothesis, "role" | "beforeMidi">,
  midi: number,
): boolean {
  return role === "IncompleteNeighbor" && Math.abs(midi - beforeMidi) <= 2;
}
