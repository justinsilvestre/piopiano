/**
 * What one way of hearing the passage holds at an event, for the screen: what it led a listener to expect and how the music answered,
 * and how far each event heard so far lies from rest. Everything here is read from what the analysis held after that event,
 * so nothing in it depends on music not heard yet. The engine's side of it is in `engine/output/toHearing.ts`.
 */
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import type { Strength } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import type { Spelling } from "#state/score/notation.ts";

/**
 * What the music did with an expectation so far. `Released` says that it went elsewhere in a way its rule allows,
 * and `Lapsed` that nothing answered it while it could still be answered.
 */
export type Outcome = "Open" | "Met" | "GoneAgainst" | "Released" | "Lapsed";

/** Where an expectation is drawn: the row of a single note's motions, or the row of what it expects, such as the chords or the key. */
export type ShownIn = "NoteMotion" | Layer;

/** Something one or more readings lead a listener to expect of the same note or chord. */
export type ExpectationShown = Readonly<{
  id: string;
  /** What is expected, in a few words, such as "B to C" or "a cadence". */
  label: string;
  shownIn: ShownIn;
  /** The event that raises the expectation, and the one that answered it, if any has. */
  from: number;
  answeredAt: number | undefined;
  /** The outcome of the strongest of the readings that expect it. */
  outcome: Outcome;
  /** The note expected, where a note is expected of a note, for drawing past the cursor. */
  expectedNote: ExpectedNote | undefined;
  /** Each reading that expects it, the strongest first. */
  reasons: readonly ExpectationReason[];
}>;

/** A note expected to follow a note heard: the note heard, by id, and the notes that would meet the expectation, the most expected first. */
export type ExpectedNote = Readonly<{
  noteId: number;
  options: readonly Readonly<{ midi: number; spelling: Spelling }>[];
}>;

/** One reading's expectation, with the rule or definition it rests on. A weaker expectation of the same note may expect another note. */
export type ExpectationReason = Readonly<{
  readingId: string;
  /** What this reading expects, in a few words, such as "C to B". */
  label: string;
  /** The reading's name, such as "C: V" or "Passing tone". */
  reading: string;
  /** How the reading hears the music, such as "in C major", "as C: V", or "as a passing tone". */
  heardAs: string;
  /** The rule or the condition of the reading's definition, as a sentence. */
  rule: string;
  /** How strongly the source words the rule; undefined for a condition of a definition, by which the reading stands or falls. */
  strength: Strength | undefined;
  citation: string;
  outcome: Outcome;
  /** What happened, as a sentence, such as "The F fell to E." Absent while the expectation is open. */
  answer: string | undefined;
}>;

/** How far one event lies from rest, in three bands. A band is absent where there is nothing to measure it from. */
export type TensionColumn = Readonly<{
  key: TensionBand | undefined;
  chord: TensionBand | undefined;
  notes: TensionBand | undefined;
}>;

export type TensionBand = Readonly<{
  sum: number;
  items: readonly TensionItem[];
}>;

/** One thing that adds to a band: what it adds, in words, the reading it comes from, and the source of the rule that counts it. */
export type TensionItem = Readonly<{
  amount: number;
  text: string;
  readingId: string;
  reading: string;
  citation: string;
}>;
