/**
 * Expectations: what a reading still requires of the music to come. An expectation belongs to the hypothesis that raises it.
 * It rests either on a condition of that hypothesis's pattern that the music has not yet met, as a passing tone waits to step on,
 * or on a general rule about what tends to follow, as a leading tone tends to rise. The music then meets it or goes against it.
 * Going against a condition of a definition leaves the reading no longer fitting its definition; going against a tendency only counts against it.
 */
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import type {
  GeneralRule,
  Strength,
} from "#state/harmonicAnalysis/patterns/generalRule.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import type { Spelling } from "#state/score/notation.ts";

/** What an expectation rests on: a general rule of a source, or a condition of the definition of the pattern its reading is an instance of. */
export type Ground =
  | Readonly<{ kind: "Tendency"; rule: GeneralRule }>
  | Readonly<{ kind: "Definition"; pattern: Pattern; condition: string }>;

/** A note of the passage, or a hypothesis about it. */
export type Subject =
  | Readonly<{ kind: "Note"; noteId: number }>
  | Readonly<{ kind: "Reading"; hypothesisId: string }>;

/** Something that would meet an expectation, as far as it can be named before it is heard. */
export type Projected =
  | Readonly<{ kind: "Note"; midi: number; spelling: Spelling }>
  | Readonly<{ kind: "Chord"; chord: Chord }>;

/**
 * What the music did with an expectation. `Released` says that what followed is an exception its rule itself allows,
 * or that the expectation passed on to what followed, as a dominant's does to the dominant seventh after it.
 * `Lapsed` says that nothing answered it while it could still be answered, as a resolution that is not employed (Kostka, Payne & Almén, p. 253),
 * or, of an expectation about a reading, that nothing answered it by the time that reading had settled.
 */
export type Outcome = "Met" | "GoneAgainst" | "Released" | "Lapsed";

/**
 * An answer to an expectation, at the event that gave it. An expectation about a note is answered by the next note in its line,
 * or by the note itself where it lapses.
 * One about a chord, a phrase, or a key is answered by a hypothesis about what follows, so that rival hypotheses may answer it differently:
 * each answer then holds only in the ways of hearing that take the hypothesis that gives it.
 */
export type Answer = Readonly<{ outcome: Outcome; at: number; by: Subject }>;

export type Expectation = Readonly<{
  id: string;
  /** The id of the hypothesis that raises the expectation. */
  raisedBy: string;
  /** The ids of the other hypotheses the expectation takes for granted, such as the key a passage began in for a return to it. */
  presumes: readonly string[];
  ground: Ground;
  /** The note, or the hypothesis, whose continuation is expected. */
  about: Subject;
  /** The event that raises the expectation: where the note begins, or where the hypothesis does. */
  from: number;
  /** What is expected, in a few words that go with the name of what it is about, such as "rises to C". */
  label: string;
  /** What would meet the expectation, the most expected first. */
  projected: readonly Projected[];
  answers: readonly Answer[];
  /** The event at which its reading was set aside or stopped raising it, where that happened while it was open. */
  droppedAt: number | undefined;
}>;

/** How strongly the expectation's source words it. A condition of a definition has no strength: the reading stands or falls by it. */
export function strengthOf(expectation: Expectation): Strength | undefined {
  return expectation.ground.kind === "Tendency"
    ? expectation.ground.rule.strength
    : undefined;
}

/**
 * The answer that holds in a way of hearing, given whether that way takes a hypothesis at an event:
 * the first answer given by a note, or by a hypothesis the way of hearing takes, or a lapse, which holds in every way of hearing.
 */
export function answerUnder(
  expectation: Expectation,
  isTakenAt: (hypothesisId: string, event: number) => boolean,
): Answer | undefined {
  return expectation.answers.find(
    (answer) =>
      answer.by.kind === "Note" ||
      answer.outcome === "Lapsed" ||
      isTakenAt(answer.by.hypothesisId, answer.at),
  );
}

/** Whether nothing has answered the expectation yet and its reading still raises it. */
export function isOpen(expectation: Expectation): boolean {
  return (
    expectation.answers.length === 0 && expectation.droppedAt === undefined
  );
}
